"""Record local Mandarin takes and conform selected readings to the locked picture."""
import argparse
from pathlib import Path
import subprocess as sp

import numpy as np
from scipy.io import wavfile

OUT = Path('local/renders/night-run/dialogue')
MODEL = Path('local/temp/night-voice/Qwen3-TTS-12Hz-1.7B-CustomVoice')
DESK, GATE, SUI, DRIVER = 'Serena', 'Uncle_Fu', 'Vivian', 'Dylan'
RATE = 24000

# Each line is a separate take so that a pickup does not change the rest of the cast.
LINES = {
    'report': (1772, DESK, '北门，报告一下。对方开的什么车？', '冷静自然地用对讲机跟同事对话。最后一句认真地发问。'),
    'tank': (1773, GATE, '坦克。', '刚看清来车，愣住了。压低声音，特别平静地说出这两个字，干脆收住。'),
    'invite': (4935, SUI, '喂，如意坊，最后一份咖喱鱼蛋。', None),
    'clock': (1775, SUI, '给你三十秒！', '年轻女生俏皮地催促好朋友，语速快，带一点笑意。'),
    'shortcut': (1776, DRIVER, '没问题，我抄个近路。', '年轻男生跟同学闲聊。声音清爽放松，说得很随意。'),
    'warning': (1777, DESK, '白衣服的同学，靠边停车！', '值班的女校卫在提醒路边的同学，语气严肃坚定，干净利落。'),
    'backup': (1778, GATE, '呼叫增援！他下水了！', '中年男人对着对讲机赶紧汇报，有点着急，语速快，语气克制。'),
    'cat': (1779, DESK, '等等，他在干什么？', '突然有点懵，先急急地打断对方，接着放轻声音，难以置信地反问。'),
    'paw': (4930, GATE, '他在跟猫握手。', None),
    'where': (1781, SUI, '喂，你到哪儿了？', '年轻女大学生日常打电话，自然地随口一问，稍快。'),
    'arrived': (1782, DRIVER, '到了。', '年轻男生有点心虚地接电话，轻轻应一声，强装镇定，短短地说完。'),
    'post': (4933, DRIVER, '北门，值勤岗。', None),
    'food': (1784, SUI, '那我帮你打包吧。', '年轻女生打电话，轻轻笑着，温柔地说，像哄男朋友。'),
}

# Take, first syllable, hard out, pause edits (source second, seconds added).
# Keep the two parts of the confession independent of the subtitle switch at frame 941.
EDIT = {
    'report':   (2,   .40,  3.39, [(1.82, -.24)]),
    'tank':     (3,  3.60,  4.33, []),
    'invite':   (4,  7.58, 10.10, [(.53, -.31), (1.74, -.20)]),
    'clock':    (3, 10.26, 11.18, []),
    'shortcut': (3, 11.48, 13.49, [(.92, .065)]),
    'warning':  (1, 20.14, 22.15, []),
    'backup':   (1, 27.73, 29.72, [(1.27, -.21)]),
    'cat':      (3, 30.04, 31.50, [(.85, -.43)]),
    'paw':      (2, 31.75, 33.10, [(.457, .15)]),
    'where':    (1, 36.16, 37.42, [(.73, -.46)]),
    'arrived':  (3, 38.03, 38.50, []),
    'post':     (2, 39.24, 40.59, []),
    'food':     (3, 43.07, 44.26, []),
}


def record(args):
    import torch
    from qwen_tts import Qwen3TTSModel

    model = Qwen3TTSModel.from_pretrained(
        str(args.model.resolve()), device_map='cuda:0', dtype=torch.bfloat16,
        attn_implementation='sdpa', local_files_only=True)
    OUT.mkdir(parents=True, exist_ok=True)
    for key, (seed, speaker, text, direction) in LINES.items():
        if args.only and key not in args.only:
            continue
        torch.manual_seed(seed)
        if direction:
            notes = [direction + n for n in ('自然口语。', '贴近话筒，节奏紧凑。', '像生活里的真实对话，情绪鲜活。')]
        else:
            notes = ['', '语速很快，声音清晰，语气自然随意。', '用平常说话的声音快速地说，低音，冷静。',
                     '说普通话，生活化的轻喜剧，语速很快，语气轻松。']
        takes, rate = model.generate_custom_voice(
            text=[text] * len(notes), language='Chinese', speaker=speaker, instruct=notes,
            max_new_tokens=78 if direction else 68, temperature=.78 if direction else .72,
            top_p=.92, subtalker_temperature=.83)
        for n, wave in enumerate(takes, 1):
            audio = np.asarray(wave, dtype=np.float32)
            if not np.isfinite(audio).all() or np.max(np.abs(audio)) < .001:
                raise ValueError(f'Invalid performance: {key}-{n}')
            wavfile.write(OUT / f'{key}-{n}.wav', rate, audio)
        print(key, speaker, [round(len(w) / rate, 2) for w in takes], flush=True)


def change_pause(wave, center, delta):
    pos, change = round(center * RATE), round(delta * RATE)
    start = pos + min(0, change // 2)
    end = start + max(0, -change)
    fade = round(.004 * RATE)
    if start < fade or end + fade > len(wave) or np.max(abs(wave[start-fade:end+fade])) > .05:
        raise ValueError(f'Review splice at {center}s. Expected a quiet gap.')
    ramp = np.linspace(0, 1, fade)
    wave[start-fade:start] *= ramp[::-1]
    wave[end:end+fade] *= ramp
    return np.concatenate([wave[:start], np.zeros(max(0, change)), wave[end:]])


def edit():
    track = np.zeros(45 * RATE, dtype=np.float32)
    for key, (take, at, stop, gaps) in EDIT.items():
        rate, wave = wavfile.read(OUT / f'{key}-{take}.wav')
        if rate != RATE or wave.ndim != 1 or wave.dtype != np.float32:
            raise ValueError(f'Invalid audio format for {key}')
        for center, delta in reversed(gaps):
            wave = change_pause(wave, center, delta)
        active = np.flatnonzero(abs(wave) > .008 * np.max(abs(wave)))
        if not active.size or not np.isfinite(wave).all():
            raise ValueError(f'Empty or invalid performance: {key}')
        length = (active[-1] - active[0] + 1) / RATE
        speed = length / (stop - at)
        if not .70 <= speed <= 1.12:
            raise ValueError(f'Review {key}, take {take} does not fit ({length:.3f}s)')
        if speed > 1:
            # Time-compress only the overrun, with padding to protect quiet consonants.
            buf = sp.check_output(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-',
                                   '-af', f'atempo={speed:.6f}', '-f', 'f32le', '-'],
                                  input=np.pad(wave, 2400).astype('<f4').tobytes())
            wave = np.frombuffer(buf, '<f4')
            active = np.flatnonzero(abs(wave) > .008 * np.max(abs(wave)))
        start = round(at * RATE) - active[0]
        end = (start + active[-1] + 1) / RATE
        if end > stop + .025:
            raise ValueError(f'{key} overlaps the next beat at {end:.3f}s')
        track[start:start+len(wave)] += wave / np.max(abs(wave)) * .85
        print(f'{key:10} {at:6.3f} .. {end:6.3f}  tempo {max(speed, 1):.3f}')
    sp.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-',
            '-sample_fmt', 's32', OUT / 'night-run-dialogue.flac'], input=track.tobytes(), check=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--model', type=Path, default=MODEL)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--only', nargs='+', choices=LINES)
    mode.add_argument('--edit', action='store_true', help='Conform previously generated WAVs without the model')
    args = parser.parse_args()
    if not args.edit:
        if not (args.model / 'model.safetensors').is_file():
            parser.error(f'Local CustomVoice model not found at {args.model}')
        record(args)
    if not args.only:
        edit()
