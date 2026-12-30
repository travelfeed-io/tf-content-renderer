/*
 * Turns the address of an Instagram post or a Spotify track that stands in the
 * text into its player.
 *
 * An address in a tag, in the text of a link or in a markdown link is left
 * alone. The two regexes this replaces also matched there: the link
 * `<a href="https://www.instagram.com/p/x/">my photo</a>` was published as the
 * visible text `<a href="`, a player and `my photo`. The Instagram one ran to
 * the last `/` of the line, and the editor writes a whole post in one line, so
 * an address in the middle of a paragraph took the rest of the post with it.
 */

// A tag (its quoted attribute values may hold `<` and `>`), a markdown link (or
// only its target, when the text holds a tag or an image), or an address with
// everything behind it (`?igsh=…` and `?si=…` of "Copy link" would otherwise be
// printed under the player). That part ends where the text goes on: at `&nbsp;`,
// a dash, a bracket or the end of a sentence. No part can match the same
// text in two ways, so the time stays linear.
const token = /<(\/?)([a-z][a-z0-9]*)(?=[\s/>])(?:[^<>"']|"[^"]*"|'[^']*')*>|(?:\[[^[\]<\n]*)?\]\([^()\s]*|(?:https?:\/\/)?(?:www\.)?instagram\.com\/p\/([\w-]+)\/[a-z0-9/-]*(?:[?#](?=[a-z0-9])(?:[a-z0-9%=+~]|_+(?=[a-z0-9])|[-.:/?#](?=[a-z0-9])|&(?:amp;)?(?=\w+=))*)?|(?:https?:\/\/)?(?:www\.)?open\.spotify\.com\/track\/([a-z0-9]+)(?:[?#](?=[a-z0-9])(?:[a-z0-9%=+~]|_+(?=[a-z0-9])|[-.:/?#](?=[a-z0-9])|&(?:amp;)?(?=\w+=))*)?/gi;

// In front of an address: it is the end of another one
// (`example.com/?url=https://…`), not one of its own. `_` is not here: it is the
// emphasis of markdown (`__https://…__`).
const partOfAnotherUrl = /[a-z0-9./=&%#]/i;

// Where the links start: an `<a>` with an href whose `</a>` comes before the
// next `<a>`. An anchor (`<a name="top"/>`) or a link that is never closed
// (`<a href="#top">Up`) would keep every address after it a plain link.
const linkStarts = text => {
  const starts = new Set();
  let open = -1;
  text.replace(token, (match, slash, tagName, instagram, spotify, offset) => {
    if (!tagName || tagName.toLowerCase() !== 'a') return;
    if (slash && open !== -1) starts.add(open);
    open = !slash && /\shref\s*=/i.test(match) ? offset : -1;
  });
  return starts;
};

const embedUrls = text => {
  const links = linkStarts(text);
  let insideLink = false;
  return text.replace(
    token,
    (match, slash, tagName, instagramId, spotifyId, offset) => {
      if (tagName) {
        if (tagName.toLowerCase() === 'a') insideLink = links.has(offset);
        return match;
      }
      if (!instagramId && !spotifyId) return match;
      if (insideLink || partOfAnotherUrl.test(text.charAt(offset - 1)))
        return match;
      return instagramId
        ? `<iframe src="https://www.instagram.com/p/${instagramId}/embed" />`
        : `<iframe src="https://open.spotify.com/embed/track/${spotifyId}" width="300" height="380" frameborder="0" allowtransparency="true" allow="encrypted-media" />`;
    },
  );
};

module.exports = { embedUrls };
