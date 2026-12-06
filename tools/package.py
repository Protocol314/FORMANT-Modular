#!/usr/bin/env python3
"""Build a reproducible project ZIP from the verified source inventory."""
from argparse import ArgumentParser
from hashlib import sha256
from pathlib import Path, PurePosixPath
from zipfile import ZipFile, ZIP_DEFLATED, ZipInfo


ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / 'MANIFEST.sha256'


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=ROOT / 'formant-modular-m7-beta.zip')
    args = parser.parse_args()
    entries = {}
    for line in MANIFEST.read_text(encoding='utf-8').splitlines():
        digest, name = line.split('  ', 1)
        relative = PurePosixPath(name)
        if relative.is_absolute() or relative.as_posix() != name or '\\' in name or ':' in name or any(
                part.startswith('.') for part in relative.parts) or name in entries or name == MANIFEST.name:
            raise ValueError(f'Invalid source inventory entry: {name}')
        source = ROOT.joinpath(*relative.parts)
        if source.resolve() != source:
            raise ValueError(f'Source paths must be regular project files: {name}')
        data = source.read_bytes()
        if sha256(data).hexdigest() != digest:
            raise ValueError(f'Source hash mismatch: {name}')
        entries[name] = data
    entries[MANIFEST.name] = MANIFEST.read_bytes()
    output = args.output.resolve()
    with ZipFile(output, 'x', compression=ZIP_DEFLATED, compresslevel=9) as archive:
        for name, data in sorted(entries.items()):
            entry = ZipInfo('formant-modular/' + name, (2026, 12, 3, 0, 0, 0))
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, data, compress_type=ZIP_DEFLATED, compresslevel=9)
    with ZipFile(output) as archive:
        for name, data in entries.items():
            if archive.read('formant-modular/' + name) != data:
                raise RuntimeError(f'ZIP verification failed: {name}')
    print(f'{output.name}: {len(entries)} files, {output.stat().st_size:,} bytes')
    print('SHA-256', sha256(output.read_bytes()).hexdigest())


if __name__ == '__main__':
    main()
