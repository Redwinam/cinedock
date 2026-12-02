#!/usr/bin/env python3
"""Strict, bidirectional validation of the icon-pack source catalogs."""
from collections import Counter
from pathlib import Path
import re
import xml.etree.ElementTree as ET

APP_RESOURCES = {'ic_launcher.png', 'tv_banner.png'}


def read_xml(file):
    try:
        return ET.parse(file).getroot()
    except ET.ParseError as error:
        raise ValueError(f'Invalid XML in {file}: {error}') from error


def unique(names, label):
    counts = Counter(names)
    duplicates = sorted(name for name, count in counts.items() if count > 1)
    if duplicates:
        raise ValueError(f'{label}: duplicates: {duplicates}')
    return set(names)


def aligned(names, expected, label):
    actual = unique(names, label)
    if actual != expected:
        raise ValueError(f'{label}: missing={sorted(expected - actual)}, extra={sorted(actual - expected)}')


def validate(source):
    source = Path(source)
    res = source / 'res'
    files = [p for p in (res / 'drawable-nodpi').iterdir() if p.is_file() and p.name not in APP_RESOURCES]
    if any(p.suffix != '.png' for p in files):
        raise ValueError('Unexpected non-PNG file in drawable-nodpi')
    icons = unique([p.stem for p in files], 'drawable files')
    catalog = read_xml(res / 'xml/catalog.xml')
    catalog_names = [item.attrib[style] for item in catalog.findall('item') for style in 'abcdefgh']
    aligned(catalog_names, icons, 'catalog.xml')
    for location in ('res/xml', 'assets'):
        directory = source / location
        drawable = read_xml(directory / 'drawable.xml')
        aligned([item.attrib['drawable'] for item in drawable.findall('item')], icons, f'{location}/drawable.xml')
        appfilter = read_xml(directory / 'appfilter.xml')
        items = appfilter.findall('item')
        manual = [item.attrib['drawable'] for item in items if 'component' not in item.attrib]
        aligned(manual, icons, f'{location}/appfilter.xml manual icons')
        components = [item.attrib['component'] for item in items if 'component' in item.attrib]
        unique(components, f'{location}/appfilter.xml components')
        for item in items:
            name = item.attrib['drawable']
            if name not in icons:
                raise ValueError(f'{location}/appfilter.xml: missing drawable {name}')
            if 'component' in item.attrib and not re.fullmatch(r'ComponentInfo\{[^/{}]+/[^{}]*\}', item.attrib['component']):
                raise ValueError(f'{location}/appfilter.xml: invalid component {item.attrib["component"]}')
    pack = read_xml(res / 'values/icon_pack.xml')
    arrays = pack.findall("string-array[@name='icon_pack']")
    if len(arrays) != 1:
        raise ValueError('icon_pack.xml: expected one icon_pack array')
    aligned([(item.text or '').strip() for item in arrays[0].findall('item')], icons, 'icon_pack.xml')
    for name in ('appfilter.xml', 'drawable.xml'):
        if (res / 'xml' / name).read_bytes() != (source / 'assets' / name).read_bytes():
            raise ValueError(f'{name}: assets and res/xml copies differ')
    return icons


if __name__ == '__main__':
    print(f'Validated {len(validate(Path(__file__).resolve().parents[1] / "app/src/main"))} icons')
