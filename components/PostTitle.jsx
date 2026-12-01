// ABOUTME: Renders a blog post title as a heading that un-scrambles once when it
// ABOUTME: first scrolls into view. The real title is exposed via aria-label.
// ABOUTME: With `link`, the title is also the link to the post, as on the post cards.

import ScrambleText from "@/components/search/ScrambleText";
import { PostLink } from "@/components/PostLink";

/**
 * @param link - make the title a link to the post. A card links its title alone, rather than wrapping itself in one
 *        link, so the link's name is all of its visible text (WCAG 2.5.3); the card stretches the link over itself
 *        (see the stretchedLink mixin) so it's still all clickable.
 * @param linkClassName - the link's class, when there is one
 */
export default function PostTitle({ post, as: As = 'h1', className, link = false, linkClassName, ...props }) {
    const title = post.title || '';
    const text = <ScrambleText text={title} duration={800} trigger="visible" />;
    return (
        <As data-testid="post-title" aria-label={title} className={className} {...props}>
            {link
                // The scramble hides itself from screen readers while it runs; the label names the link meanwhile.
                ? <PostLink post={post} aria-label={title} className={linkClassName}>{text}</PostLink>
                : text}
        </As>
    );
}
