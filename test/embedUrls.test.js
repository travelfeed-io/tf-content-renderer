const assert = require('node:assert/strict');
const test = require('node:test');
const { processBody } = require('../src');
const { embedUrls } = require('../src/helpers/embedUrls');

const render = body => processBody(body).body;
const players = html =>
  (html.match(/<iframe[^>]* src="[^"]*"/g) || []).map(
    tag => / src="([^"]*)"/.exec(tag)[1],
  );

const POST = 'https://www.instagram.com/p/B76FPqEBH0y/';
const PLAYER = 'https://www.instagram.com/p/B76FPqEBH0y/embed';
const TRACK = 'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC';
const TRACK_PLAYER =
  'https://open.spotify.com/embed/track/4uLU6hMCjMI75M1A2tKUQC';

test('an address on its own line becomes a player', () => {
  for (const [address, player] of [
    [POST, PLAYER],
    ['instagram.com/p/B76FPqEBH0y/', PLAYER],
    [TRACK, TRACK_PLAYER],
  ]) {
    const html = render(`Intro\n\n${address}\n\nOutro`);
    assert.deepEqual(players(html), [player]);
    assert.ok(html.includes('<p>Intro</p>'), html);
    assert.ok(html.includes('<p>Outro</p>'), html);
  }
});

test('"Copy link" adds a query, which is not printed under the player', () => {
  for (const [address, player] of [
    [`${POST}?igsh=MzRlODBiNWFlZA==`, PLAYER],
    [`${POST}?img_index=2`, PLAYER],
    [`${TRACK}?si=0f1e2d`, TRACK_PLAYER],
  ]) {
    const html = render(`<p>Intro</p>\n\n${address}\n\n<p>Outro</p>`);
    assert.deepEqual(players(html), [player]);
    assert.ok(!/igsh|img_index|si=/.test(html), html);
  }
});

// The editor writes the blocks of a post without line breaks between them.
test('a link to an Instagram post or a track stays a link', () => {
  for (const address of [POST, `${POST}?igsh=x`, TRACK, `${TRACK}?si=x`]) {
    const html = render(
      `<p>See <a href="${address}">my photo</a> of it.</p><p>Outro</p>`,
    );
    assert.deepEqual(players(html), []);
    assert.match(html, /^<p>See <a [^>]*>my photo<\/a> of it\.<\/p>/);
    assert.ok(html.endsWith('<p>Outro</p>'), html);
  }
  const markdown = render(`See [my photo](${POST}) of it.`);
  assert.deepEqual(players(markdown), []);
  assert.match(markdown, /<p>See <a [^>]*>my photo<\/a> of it\.<\/p>/);
  // The address itself as the text of the link.
  const own = render(`<p><a href="${POST}">${POST}</a></p><p>Outro</p>`);
  assert.deepEqual(players(own), []);
  assert.ok(own.endsWith(`>${POST}</a></p><p>Outro</p>`), own);
  for (const address of [POST, TRACK]) {
    for (const text of [address, `my post ${address} here`]) {
      const html = render(`Look [${text}](${address}) now`);
      assert.deepEqual(players(html), []);
      assert.match(html, /^<p>Look <a [^>]*>[^<]*<\/a> now<\/p>\n$/);
      assert.ok(html.includes(`>${text}</a>`), html);
    }
  }
});

test('an anchor or a link that is not closed leaves the players after it', () => {
  for (const tag of [
    '<a name="top"/>',
    '<a name="top">',
    '<a name="top"></a>',
    '<a href="#top"/>',
    '<a href="#top">Up',
  ]) {
    for (const end of ['End', '<a href="https://example.com/">End</a>']) {
      const html = render(`${tag}\n\n${POST}\n\n${TRACK}\n\n${end}`);
      assert.deepEqual(players(html), [PLAYER, TRACK_PLAYER], `${tag} ${end}`);
    }
  }
  // The text of a link that comes after it is still the text of a link.
  const text = `<a href="#top">Up <a href="${POST}">${POST}</a>`;
  assert.equal(embedUrls(text), text);
});

test('an address in a paragraph keeps the rest of the post', () => {
  const { body, excerpt } = processBody(
    `<p>Look at ${POST} and more.</p><p>Second.</p><p>Third.</p>`,
  );
  assert.deepEqual(players(body), [PLAYER]);
  assert.ok(body.includes('and more.'), body);
  assert.ok(body.endsWith('<p>Second.</p><p>Third.</p>'), body);
  assert.ok(excerpt.includes('Second.'), excerpt);
});

test('an address in a button or in an embed code is not touched', () => {
  const json = JSON.stringify({
    type: 'button',
    data: { link: POST, text: "It's here" },
  }).replace(/"/g, '&quot;');
  const button = `<div json="${json}"><a href='${POST}'><center>b</center></a></div>`;
  assert.equal(embedUrls(button), button);
  const html = render(`<iframe src="${POST}embed/captioned/?cr=1"></iframe>x`);
  assert.deepEqual(players(html), [PLAYER]);
  assert.ok(!html.includes('&lt;iframe'), html);
});

test('the text behind a copied address stays', () => {
  for (const [behind, rest] of [
    ['&nbsp;Mount&nbsp;Fuji', '&nbsp;Mount&nbsp;Fuji'],
    ['—Kyoto at dawn', '—Kyoto at dawn'],
    ['[Map](/map)', '[Map](/map)'],
    ['. The next day', '. The next day'],
    [', then home', ', then home'],
    ['|second cell|', '|second cell|'],
    ['&amp;utm_source=copy&nd=1 and more', ' and more'],
    ['%3D%3D#top!', '!'],
    ['--Kyoto', '--Kyoto'],
    ['_x-y.z__ today', '__ today'],
  ])
    for (const [address, player] of [
      [`${TRACK}?si=abc`, TRACK_PLAYER],
      [`${POST}?igsh=MXJ1bG`, PLAYER],
    ]) {
      const html = embedUrls(`Before ${address}${behind}`);
      assert.deepEqual(players(html), [player]);
      assert.equal(html.replace(/<iframe[^>]*>/, ''), `Before ${rest}`);
    }
});

test('the question mark of a sentence stays', () => {
  for (const address of [TRACK, POST])
    assert.match(embedUrls(`Do you know ${address}? I do`), /\/>\? I do$/);
});

test('an address in markdown emphasis becomes a player', () => {
  for (const mark of ['_', '__', '*', '**'])
    for (const address of [TRACK, POST, `${TRACK}?si=abc`, `${POST}?igsh=a`]) {
      const html = embedUrls(`See ${mark}${address}${mark} today`);
      assert.equal(players(html).length, 1);
      assert.equal(
        html.replace(/<iframe[^>]*>/, ''),
        `See ${mark}${mark} today`,
      );
    }
});

test('an address inside another address is not touched', () => {
  const text = `https://example.com/?u=${POST} https://example.com/a#${TRACK} business.instagram.com/p/a/`;
  assert.equal(embedUrls(text), text);
});

test('hostile text of one megabyte takes no noticeable time', () => {
  for (const part of [
    '<a ',
    '<a "',
    `<a "'`,
    '<a href=x>',
    '](',
    '[',
    '[a ',
    'instagram.com/p/',
    'instagram.com/p/a/ ',
    'instagram.com/p/a/?a=b&',
    'instagram.com/p/a/?&a',
    'open.spotify.com/track/a?.',
    'open.spotify.com/track/a?a',
    'open.spotify.com/track/a?a__',
    'instagram.com/p/a/?a_',
    '_',
    '-',
  ]) {
    const text = part.repeat(Math.ceil(1000000 / part.length));
    const start = Date.now();
    embedUrls(text);
    assert.ok(Date.now() - start < 1000, part);
  }
});
