import io
import unittest
from tools.verify_bundle import read_xml

class XmlValidationTests(unittest.TestCase):
    def test_escaped_characters_round_trip(self):
        root = read_xml(io.StringIO('<resources><item component="a&amp;b&lt;c&quot;d" /></resources>'))
        self.assertEqual(root[0].attrib['component'], 'a&b<c"d')

    def test_unescaped_characters_rejected(self):
        for value in ('a&b', 'a<b', 'a"b'):
            with self.subTest(value=value), self.assertRaises(ValueError):
                read_xml(io.StringIO(f'<resources><item component="{value}" /></resources>'))

if __name__ == '__main__':
    unittest.main()
