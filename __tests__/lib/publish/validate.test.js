/**
 * ABOUTME: Tests for the local checks run on a post folder before anything touches the network.
 * ABOUTME: Builds folder objects in memory; the file system is covered by the PostFolder tests.
 *
 * @jest-environment node
 */

import { findAccessibilityWarnings, validatePostFolder } from '@/lib/publish/validate';

const file = (path) => ({ path, name: path.split('/').pop() });

function folder({ post = {}, intro = '<p>i</p>', body = '', files = ['images/hero.jpg', 'docs/route.pdf'] } = {}) {
    return { post: { title: 'My Trip', ...post }, intro, body, files: files.map(file) };
}

test('a minimal folder is valid', () => {
    expect(validatePostFolder(folder())).toEqual([]);
});

test('a datePosted may give seconds, as a pulled older post does', () => {
    expect(validatePostFolder(folder({ post: { datePosted: '2007-06-21 17:15:09' } }))).toEqual([]);
});

test('a leap day is a valid datePosted', () => {
    expect(validatePostFolder(folder({ post: { datePosted: '2028-02-29 23:59' } }))).toEqual([]);
});

test('a fully filled-in folder is valid', () => {
    const valid = folder({
        post: {
            datePosted: '2026-10-03 14:30',
            titleImage: 'images/hero.jpg',
            via: { url: 'https://example.com', title: 'Example', text: 'via' },
            tags: ['bikes'],
            attachments: [{ path: 'images/hero.jpg', title: 'Hero', gallery: true }],
            entryId: 3421
        },
        intro: '<img src="images/hero.jpg">',
        body: '<a href="docs/route.pdf">route</a>'
    });

    expect(validatePostFolder(valid)).toEqual([]);
});

test.each([true, false, undefined, null])('a post.json with pinned %p is valid', (pinned) => {
    expect(validatePostFolder(folder({ post: { pinned } }))).toEqual([]);
});

test('reports a pinned that is not a boolean', () => {
    expect(validatePostFolder(folder({ post: { pinned: 'yes' } }))).toEqual([
        'post.json: "pinned" must be true, false or absent.'
    ]);
});

test.each([
    ['blank title', { post: { title: '  ' } }, '"title"'],
    ['missing title', { post: { title: undefined } }, '"title"'],
    ['date without time', { post: { datePosted: '2026-10-03' } }, '"datePosted"'],
    ['month 13', { post: { datePosted: '2026-13-01 10:00' } }, '"datePosted"'],
    ['February 30', { post: { datePosted: '2026-02-30 10:00' } }, '"datePosted"'],
    ['hour 24', { post: { datePosted: '2026-10-03 24:00' } }, '"datePosted"'],
    ['minute 60', { post: { datePosted: '2026-10-03 10:60' } }, '"datePosted"'],
    ['second 60', { post: { datePosted: '2026-10-03 10:59:60' } }, '"datePosted"'],
    ['titleImage in docs/', { post: { titleImage: 'docs/route.pdf' } }, '"titleImage"'],
    ['entryId as a string', { post: { entryId: '3421' } }, '"entryId"'],
    ['titleImage not in folder', { post: { titleImage: 'images/nope.jpg' } }, '"titleImage"'],
    ['via not an object', { post: { via: 'x' } }, '"via"'],
    ['via field not a string', { post: { via: { url: 5 } } }, '"via.url"'],
    ['tags not an array', { post: { tags: 'bikes' } }, '"tags"'],
    ['blank tag', { post: { tags: [''] } }, '"tags"'],
    ['attachments not an array', { post: { attachments: {} } }, '"attachments" must be an array'],
    ['attachment without path', { post: { attachments: [{ title: 'x' }] } }, 'attachments[0] needs a "path"'],
    ['attachment path not in folder', { post: { attachments: [{ path: 'images/nope.jpg' }] } }, 'attachments[0] "images/nope.jpg"'],
    ['attachment listed twice', { post: { attachments: [{ path: 'images/hero.jpg' }, { path: 'images/hero.jpg' }] } }, 'listed twice'],
    ['missing intro.html', { intro: null }, 'intro.html is missing'],
    ['two files with one name', { files: ['images/x.jpg', 'docs/x.jpg'] }, '"x.jpg" appears more than once'],
    ['intro references a missing file', { intro: '<img src="images/nope.jpg">' }, 'intro.html: "images/nope.jpg"'],
    ['body references a missing file', { body: '<a href="docs/nope.pdf">x</a>' }, 'body.html: "docs/nope.pdf"']
])('reports %s', (description, args, expected) => {
    expect(validatePostFolder(folder(args)).join('\n')).toContain(expected);
});

test('reports every problem at once', () => {
    const errors = validatePostFolder(folder({ post: { title: '', titleImage: 'images/nope.jpg' }, intro: null }));

    expect(errors).toHaveLength(3);
});

describe('findAccessibilityWarnings (#133)', () => {
    const warnings = (intro, body = '') => findAccessibilityWarnings(folder({ intro, body }));

    test('well-formed HTML has no warnings', () => {
        expect(warnings(
            '<img src="images/hero.jpg" alt="The trailhead">',
            '<iframe src="https://example.com/map" title="Route map"></iframe>'
            + '<table><tr><th>Day</th><th><abbr title="kilometres">km</abbr></th></tr></table>'
        )).toEqual([]);
    });

    test('an image with empty alt is fine: it says the image is decorative', () => {
        expect(warnings('<img src="images/hero.jpg" alt="">')).toEqual([]);
    });

    test.each([
        ['an image with no alt', '<img src="images/hero.jpg">', 'intro.html: <img src="images/hero.jpg"> has no alt'],
        ['an iframe with no title', '<iframe src="https://example.com/map"></iframe>',
            'intro.html: <iframe src="https://example.com/map"> has no title'],
        ['an iframe with a blank title', `<iframe title=' ' src='https://example.com/map'></iframe>`,
            'intro.html: <iframe src="https://example.com/map"> has no title'],
        ['an empty table header', '<table><tr><th></th><th>km</th></tr></table>', 'intro.html: a table has an empty <th>'],
        ['a table header holding only a space', '<table><tr><th> &nbsp; </th></tr></table>', 'intro.html: a table has an empty <th>'],
    ])('warns about %s', (_, html, message) => {
        const found = warnings(html);
        expect(found).toHaveLength(1);
        expect(found[0]).toContain(message);
    });

    test('names the file each problem is in, and finds every one', () => {
        expect(warnings('<img src="a.jpg"><img src="b.jpg">', '<th></th>')).toEqual([
            expect.stringContaining('intro.html: <img src="a.jpg">'),
            expect.stringContaining('intro.html: <img src="b.jpg">'),
            expect.stringContaining('body.html: a table has an empty <th>'),
        ]);
    });

    test('a missing intro.html has no warnings; validatePostFolder reports it', () => {
        expect(findAccessibilityWarnings(folder({ intro: null }))).toEqual([]);
    });

    test('they are warnings, not problems: the folder still validates', () => {
        expect(validatePostFolder(folder({ intro: '<img src="images/hero.jpg">' }))).toEqual([]);
    });
});
