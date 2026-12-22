"""Render the scripted phone and dispatch voices with local Windows SAPI."""
from pathlib import Path
import wave
import win32com.client as com

folder = Path('local/renders/night-run/radio')
folder.mkdir(exist_ok=True, parents=True)
lines = [
    ('report', 'Huihui', 2, '北门，报告一下。对方开的什么车？'),
    ('tank', 'Kangkang', -1, '坦克。'),
    ('invite', 'Yaoyao', 1, '喂，如意坊，最后一份咖喱鱼蛋。'),
    ('clock', 'Yaoyao', 1, '给你三十秒。'),
    ('shortcut', 'Kangkang', 1, '没问题。我抄个近路。'),
    ('warning', 'Huihui', 2, '白衣服的同学，靠边停车！'),
    ('backup', 'Kangkang', 2, '呼叫增援！他下水了！'),
    ('cat', 'Huihui', 2, '等等，他在干什么？'),
    ('paw', 'Kangkang', 1, '他在，跟猫握手。'),
    ('where', 'Yaoyao', 2, '喂？你到哪儿了？'),
    ('post', 'Kangkang', 0, '到了。北门，值勤岗。'),
    ('food', 'Yaoyao', 1, '那我帮你打包吧。'),
]
catalog = com.Dispatch('SAPI.SpObjectTokenCategory')
catalog.SetId(r'HKEY_LOCAL_MACHINE\SOFTWARE\Microsoft\Speech_OneCore\Voices', False)
voices = {v.GetDescription().split()[1]: v for v in catalog.EnumerateTokens()}
for key, speaker, rate, text in lines:
    dest = folder / (key + '.wav')
    speech = com.Dispatch('SAPI.SpVoice')
    speech.Voice = voices[speaker]
    speech.Rate = rate
    stream = com.Dispatch('SAPI.SpFileStream')
    stream.Format.Type = 22
    stream.Open(str(dest.resolve()), 3, False)
    try:
        speech.AudioOutputStream = stream
        speech.Speak(text)
    finally:
        stream.Close()
    with wave.open(str(dest), 'rb') as f:
        print(key, speaker, round(f.getnframes() / f.getframerate(), 3))
