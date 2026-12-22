"""Collect only the public image attachments in the SMU project and campus reports."""
from pathlib import Path
from urllib.parse import urljoin, urlparse
import json
import subprocess
from bs4 import BeautifulSoup
from PIL import Image

folder = Path(__file__).resolve().parents[2] / 'data/surveys'
folder.mkdir(parents=True,exist_ok=True)
manifests=folder.parent/'manifests'
manifests.mkdir(exist_ok=True)
pages = {
    'project': ('https://portal.smu.edu.cn/hqbzb/info/1731/16971.htm', range(30)),
    'flag': ('https://news.smu.edu.cn/info/1012/132966.htm', [0, 1, 2, 3]),
    'track': ('https://www.smu.edu.cn/info/1139/56699.htm', [0, 1, 2, 5, 11, 12, 13, 14, 15, 16, 17, 18]),
    'plaza': ('https://news.smu.edu.cn/info/1014/24886.htm', range(6)),
    'plan': ('https://portal.smu.edu.cn/hqbzb/info/1731/17001.htm', range(4)),
    'ceremony': ('https://www.smu.edu.cn/info/1139/4733.htm', range(5)),
    'design': ('https://portal.smu.edu.cn/hqbzb/info/1731/17011.htm', range(14)),
    'designland': ('https://portal.smu.edu.cn/hqbzb/info/1731/16991.htm', range(23)),
}


def get(url, path):
    if path.exists() and path.stat().st_size:
        if path.suffix == '.html':
            return True
        try:
            with Image.open(path) as im:
                im.load()
            return True
        except OSError:
            pass
    if urlparse(url).hostname not in ('www.smu.edu.cn', 'portal.smu.edu.cn', 'news.smu.edu.cn'):
        return False
    temp = path.with_suffix('.partial')
    result = subprocess.run(['curl.exe', '-fsSL', '--max-time', '50', '--proto', '=https', url, '-o', str(temp)])
    if result.returncode:
        return False
    temp.replace(path)
    return True


def collect():
    refs = {}
    for source, (url, indexes) in pages.items():
        page = folder / f'smu-{source}.html'
        if not get(url, page):
            continue
        soup = BeautifulSoup(page.read_bytes(), 'html.parser', from_encoding='utf-8')
        for i, tag in enumerate(soup.select('img[src*="__local"]')):
            if i not in indexes:
                continue
            for src in dict.fromkeys([tag.get('src'),tag.get('orisrc')]):
                if not src or not src.startswith('/__local/'):
                    continue
                ref = urljoin(url, src)
                key = f'{source}-{i:02}'
                path = folder / ('ref-' + key + '-' + Path(src).stem[-5:] + Path(src).suffix)
                if not get(ref, path):
                    continue
                try:
                    with Image.open(path) as im:
                        size = im.size
                        im.load()
                except OSError:
                    continue
                refs[key] = dict(file=path.name, source=url, image=ref, size=size)
                print(key,size,flush=True)
                break
        (manifests/'field-references.json').write_text(json.dumps(refs,indent=2), encoding='utf8')


if __name__ == '__main__':
    collect()
