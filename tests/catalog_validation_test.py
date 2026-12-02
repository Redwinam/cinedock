import tempfile
import unittest
from pathlib import Path
from tools.validate_catalog import validate


class CatalogValidationTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        for directory in ('res/xml', 'res/values', 'res/drawable-nodpi', 'assets'):
            (self.root / directory).mkdir(parents=True)
        names = [f'{style}_test' for style in 'abcdefgh']
        for name in names:
            (self.root / 'res/drawable-nodpi' / (name + '.png')).touch()
        self.write('res/xml/catalog.xml', '<catalog><item ' + ' '.join(f'{s}="{n}"' for s, n in zip('abcdefgh', names)) + '/></catalog>')
        self.write('res/values/icon_pack.xml', '<resources><string-array name="icon_pack">' + ''.join(f'<item>{n}</item>' for n in names) + '</string-array></resources>')
        self.drawable = '<resources>' + ''.join(f'<item drawable="{n}"/>' for n in names) + '</resources>'
        self.appfilter = '<resources><item component="ComponentInfo{test/}" drawable="a_test"/>' + ''.join(f'<item drawable="{n}"/>' for n in names) + '</resources>'
        self.copies('drawable.xml', self.drawable)
        self.copies('appfilter.xml', self.appfilter)

    def write(self, file, contents):
        (self.root / file).write_text(contents)

    def copies(self, name, contents):
        for directory in ('res/xml', 'assets'):
            self.write(f'{directory}/{name}', contents)

    def test_valid_and_orphan_file(self):
        self.assertEqual(len(validate(self.root)), 8)
        (self.root / 'res/drawable-nodpi/extra.png').touch()
        with self.assertRaisesRegex(ValueError, 'missing'):
            validate(self.root)

    def test_missing_and_duplicate_pack_entries(self):
        path = self.root / 'res/values/icon_pack.xml'
        original = path.read_text()
        for modified in (original.replace('<item>a_test</item>', ''), original.replace('<item>a_test</item>', '<item>a_test</item>' * 2)):
            path.write_text(modified)
            with self.assertRaises(ValueError):
                validate(self.root)

    def test_dangling_manual_and_duplicate_component(self):
        for modified in (self.appfilter.replace('drawable="h_test"', 'drawable="missing"'),
                         self.appfilter.replace('<item component=', '<item component="ComponentInfo{test/}" drawable="a_test"/><item component=', 1)):
            self.copies('appfilter.xml', modified)
            with self.assertRaises(ValueError):
                validate(self.root)

    def test_invalid_xml_and_copy_mismatch(self):
        self.copies('drawable.xml', self.drawable.replace('a_test', 'a&test', 1))
        with self.assertRaisesRegex(ValueError, 'Invalid XML'):
            validate(self.root)
        self.copies('drawable.xml', self.drawable)
        self.write('assets/drawable.xml', self.drawable + '\n')
        with self.assertRaisesRegex(ValueError, 'copies differ'):
            validate(self.root)


if __name__ == '__main__':
    unittest.main()
