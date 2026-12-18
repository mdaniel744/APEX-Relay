import sys, xml.etree.ElementTree as ET
root=ET.parse(sys.argv[1])
ids=set()
for row in root.findall('./channel/item'):
    get=lambda k: row.findtext('{http://base.google.com/ns/1.0}'+k)
    assert get('id') and get('id') not in ids
    ids.add(get('id'))
    assert get('link').endswith('?variant='+get('id'))
    assert get('price').endswith(' USD')
    assert get('image_link').startswith('https://preview.invalid/')
    if get('availability') in ['preorder','backorder']: assert get('availability_date')
assert ids
print(len(ids),'unique private XML samples parsed')
