type Tree = { [key: string]: string | Tree };

function flatten(tree: Tree, prefix = ''): Record<string, string> {
  return Object.entries(tree).reduce<Record<string, string>>((all, [key, value]) => {
    if (typeof value === 'string') all[prefix + key] = value;
    else Object.assign(all, flatten(value, `${prefix}${key}.`));
    return all;
  }, {});
}

const placeholders = (text: string) => (text.match(/\{\{?\w+\}?\}/g) ?? []).sort();

export function describeSource(locale: Tree) {
  it('has no empty text', () => {
    const entries = Object.entries(flatten(locale));
    expect(entries.length).toBeGreaterThan(0);
    expect(entries.filter(([, value]) => !value.trim())).toEqual([]);
  });
}

export function describeTranslation(translation: Tree, source: Tree) {
  const to = flatten(translation);
  const from = flatten(source);

  it('translates exactly the source keys', () => {
    expect(Object.keys(to).sort()).toEqual(Object.keys(from).sort());
  });

  it('keeps every placeholder', () => {
    // Plural forms may spell a count out in words, as Arabic does for one and two.
    const changed = Object.keys(from).filter(
      (key) => !/_(zero|one|two)$/.test(key) && String(placeholders(to[key])) !== String(placeholders(from[key])),
    );
    expect(changed).toEqual([]);
  });

  it('is written in Arabic', () => {
    const arabic = Object.values(to).filter((value) => /[؀-ۿ]/.test(value));
    expect(arabic.length / Object.values(to).length).toBeGreaterThan(0.85);
  });
}
