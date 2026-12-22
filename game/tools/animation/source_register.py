'''Offline FBX source inventory. Never read browser or account state.'''
import argparse
from datetime import date
from hashlib import sha256
import json
from pathlib import Path
from urllib.parse import urlsplit

HOME = Path(__file__).resolve().parents[3] / 'local/mixamo'
REGISTER = HOME / 'source-register.json'
FIELDS = ('name','url','acquired','character','settings','review')


def fingerprint(path):
    digest = sha256()
    with path.open('rb') as f:
        for block in iter(lambda: f.read(1024*1024), b''):
            digest.update(block)
    return digest.hexdigest()


def read_register():
    if not REGISTER.is_file():
        return dict(version=1, terms='https://www.adobe.com/legal/terms.html',
                    faq='https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html', assets={})
    doc = json.loads(REGISTER.read_text(encoding='utf-8-sig'))
    if doc.get('version')!=1 or not isinstance(doc.get('assets'),dict):
        raise ValueError('Unexpected source register schema')
    return doc


def scan(doc):
    assets = doc['assets']
    for item in assets.values():
        item['paths'] = []
    for folder in ('characters','animations'):
        base = HOME / folder
        for path in sorted(base.rglob('*')):
            if path.suffix.lower()!='.fbx' or not path.is_file():
                continue
            if not path.resolve().is_relative_to(base.resolve()):
                raise ValueError('Unexpected source link')
            key = fingerprint(path)
            item = assets.setdefault(key, dict.fromkeys(FIELDS))
            item.setdefault('firstFilename',path.name)
            item.setdefault('paths',[]).append(path.relative_to(HOME).as_posix())
            item['bytes'] = path.stat().st_size
            with path.open('rb') as f:
                item['binaryFBX'] = f.read(18)==b'Kaydara FBX Binary'
    return doc


def main():
    parser = argparse.ArgumentParser()
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--update', action='store_true')
    mode.add_argument('--record', help='Relative to ../local/mixamo, e.g. characters/Male.fbx')
    mode.add_argument('--check', action='store_true')
    for field in FIELDS:
        parser.add_argument('--'+field)
    opts = parser.parse_args()
    before = read_register()
    doc = scan(json.loads(json.dumps(before)))
    if opts.record:
        found = [a for a in doc['assets'].values() if Path(opts.record).as_posix() in a['paths']]
        if len(found)!=1:
            parser.error('No matching local character or animation FBX')
        if opts.url:
            url = urlsplit(opts.url)
            if url.scheme!='https' or url.netloc not in ('mixamo.com','www.mixamo.com') or url.query:
                parser.error('Use a public Mixamo page URL, without account or download parameters')
        if opts.acquired:
            date.fromisoformat(opts.acquired)
        if opts.review not in (None,'pending','confirmed','rejected'):
            parser.error('Choose pending, confirmed or rejected')
        found[0].update({k:getattr(opts,k) for k in FIELDS if getattr(opts,k) is not None})
    elif any(getattr(opts,k) is not None for k in FIELDS):
        parser.error('Use --record to update a specific source')
    active = [a for a in doc['assets'].values() if a['paths']]
    problems = [a['paths'] for a in active if not a['binaryFBX'] or a['review']!='confirmed'
                or not all(a.get(k) for k in FIELDS)]
    if opts.update or opts.record:
        HOME.mkdir(parents=True,exist_ok=True)
        tmp = REGISTER.with_suffix('.tmp')
        tmp.write_text(json.dumps(doc,indent=2,ensure_ascii=False)+'\n',encoding='utf8')
        tmp.replace(REGISTER)
    print(json.dumps(dict(active=len(active),archived=len(doc['assets'])-len(active),
                          incomplete=problems,changed=doc!=before),ensure_ascii=False))
    if opts.check and (doc!=before or problems or not active):
        raise SystemExit(1)


if __name__=='__main__':
    main()
