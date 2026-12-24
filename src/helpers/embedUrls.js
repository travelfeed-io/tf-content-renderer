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

// A tag (its quoted attribute values may hold `<` and `>`), a markdown link
// target, or an address with everything behind it (`?igsh=…` and `?si=…` of
// "Copy link" would otherwise be printed under the player). No part can match
// the same text in two ways, so the time stays linear.
const token = /<(\/?)([a-z][a-z0-9]*)(?=[\s/>])(?:[^<>"']|"[^"]*"|'[^']*')*>|\]\([^()\s]*|(?:https?:\/\/)?(?:www\.)?instagram\.com\/p\/([\w-]+)\/[\w/-]*(?:[?#][^\s<>"')\]]*)?|(?:https?:\/\/)?(?:www\.)?open\.spotify\.com\/track\/([a-z0-9]+)(?:[?#][^\s<>"')\]]*)?/gi;

// In front of an address: it is the end of another one
// (`example.com/?url=https://…`), not one of its own.
const partOfAnotherUrl = /[\w./=&%]/;

const embedUrls = text => {
  let insideLink = false;
  return text.replace(
    token,
    (match, slash, tagName, instagramId, spotifyId, offset) => {
      if (tagName) {
        if (tagName.toLowerCase() === 'a') insideLink = slash === '';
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
