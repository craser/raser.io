// ABOUTME: Tests PostToHtml: relative href/src URLs in post HTML become root-relative, and every
// ABOUTME: URL that already resolves the same from any page (schemes, root, #, ?) is left alone; YouTube embeds become thumbnails.

import PostToHtml from '@/model/PostToHtml';

describe('PostToHtml', () => {
    const html = (markup) => new PostToHtml({ intro: markup, body: markup });

    it('returns the intro and body as HTML', () => {
        const postHtml = new PostToHtml({ intro: '<p>intro</p>', body: '<p>body</p>' });
        expect(postHtml.getIntro()).toBe('<p>intro</p>');
        expect(postHtml.getBody()).toBe('<p>body</p>');
    });

    it('makes relative hrefs root-relative', () => {
        expect(html('<a href="archive/2692">x</a>').getBody()).toBe('<a href="/archive/2692">x</a>');
        expect(html('<a href="archive/2692">x</a>').getIntro()).toBe('<a href="/archive/2692">x</a>');
    });

    it('makes relative srcs root-relative', () => {
        expect(html('<img src="images/foo.jpg">').getBody()).toBe('<img src="/images/foo.jpg">');
    });

    it('handles single-quoted attributes, other attributes, and odd spacing', () => {
        expect(html(`<a class="x" HREF = 'archive/1' title="t">x</a>`).getBody())
            .toBe(`<a class="x" HREF = '/archive/1' title="t">x</a>`);
    });

    it('normalizes every link in the markup', () => {
        expect(html('<a href="archive/1">a</a> <a href="tags/foo">b</a>').getBody())
            .toBe('<a href="/archive/1">a</a> <a href="/tags/foo">b</a>');
    });

    it.each([
        'https://example.com/page',
        'http://example.com/page',
        '//cdn.example.com/x.js',
        '/archive/2692',
        '#fn1',
        '?page=2',
        'mailto:chris@example.com',
        'tel:5551234',
        'data:image/png;base64,AAAA',
        '',
    ])('leaves %p untouched', (url) => {
        const markup = `<a href="${url}">x</a>`;
        expect(html(markup).getBody()).toBe(markup);
    });

    it('does not touch text that merely looks like an attribute', () => {
        const markup = '<p>set data-href="archive/1" here</p>';
        expect(html(markup).getBody()).toBe(markup);
    });

    it('turns YouTube embeds into click-to-play thumbnails, in the intro and the body', () => {
        const embed = '<iframe src="https://www.youtube.com/embed/abc123" title="YouTube video player"></iframe>';
        expect(html(embed).getIntro()).toContain('data-youtube-src="https://www.youtube.com/embed/abc123"');
        expect(html(embed).getBody()).toContain('data-youtube-src="https://www.youtube.com/embed/abc123"');
        expect(html(embed).getBody()).not.toContain('<iframe');
    });

    it('passes missing intro and body through unchanged', () => {
        const postHtml = new PostToHtml({});
        expect(postHtml.getIntro()).toBeUndefined();
        expect(postHtml.getBody()).toBeUndefined();
    });

    // Older posts' HTML predates the publish tool's accessibility warnings; fix what can be fixed as it renders (#133).
    describe('accessibility fixes for older posts (#133)', () => {
        it('titles an untitled iframe by the site it embeds', () => {
            expect(html('<iframe src="https://www.strava.com/activities/1/embed/abc" width="590"></iframe>').getBody())
                .toBe('<iframe title="Embedded content from strava.com" src="https://www.strava.com/activities/1/embed/abc" width="590"></iframe>');
        });

        it('titles an iframe whose title is blank', () => {
            expect(html(`<iframe title="" src='https://player.vimeo.com/video/1'></iframe>`).getBody())
                .toBe(`<iframe title="Embedded content from player.vimeo.com" src='https://player.vimeo.com/video/1'></iframe>`);
        });

        it('titles an iframe with no usable src generically', () => {
            expect(html('<iframe srcdoc="<p>x</p>"></iframe>').getBody())
                .toBe('<iframe title="Embedded content" srcdoc="<p>x</p>"></iframe>');
        });

        it('leaves an iframe that has a title alone', () => {
            const titled = '<iframe src="https://example.com/map" title="Route map"></iframe>';
            expect(html(titled).getBody()).toBe(titled);
        });

        it('makes an empty table header an ordinary cell, as in a table\'s top-left corner', () => {
            expect(html('<table><tr><th></th><th>km</th></tr><tr><th>Mon</th><td>12</td></tr></table>').getBody())
                .toBe('<table><tr><td></td><th>km</th></tr><tr><th>Mon</th><td>12</td></tr></table>');
        });

        it('counts a header holding only spaces or &nbsp; as empty, and keeps its attributes', () => {
            expect(html('<th class="corner"> &nbsp; </th>').getBody()).toBe('<td class="corner"> &nbsp; </td>');
        });

        it.each(['&nbsp', '&#160;', '&#xA0;', '&#160', '\u00a0'])(
            'counts a header holding only %j, a non-breaking space however it is written, as empty', (space) => {
                expect(html(`<th>${space}</th>`).getBody()).toBe(`<td>${space}</td>`);
            });

        it('does not take &nbsp without a semicolon as empty when text follows it', () => {
            expect(html('<th>&nbspx</th>').getBody()).toBe('<th>&nbspx</th>');
        });

        it('leaves headers with text, or with an element such as an image, alone', () => {
            const headers = '<th>Day</th><th><img src="/km.png" alt="km"></th>';
            expect(html(headers).getBody()).toBe(headers);
        });
    });
});

