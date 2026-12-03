# Amazon Associates links

Where an Amazon link could go, site-wide (pages, the PHP course, drafts).
Light touch: about one link per two or three pages. The `<amzn>` component
(content/components/amzn.html) does both kinds: inline, and a small cover
floated right (covers in public/img/amazon/, 240 wide, from Open Library).
Links are `https://www.amazon.com/dp/ISBN10?tag=harrshomeonthewe` (or a
search link with the tag, for things that aren't books).

Placed 2026-12-03: everything in Recommended except projects (Hypermedia
Systems, turned down). The mastermind draft got inline links for Sivers
(*Anything You Want*), Greene (*The Laws of Human Nature*), Tufte (*The Visual
Display of Quantitative Information*), Tog (*Tog on Interface*) and Nielsen
(*Designing Web Usability*).

## Already live (check the Associates tag)

These use `amzn.to` short links; make sure each carries the tag, regenerate
any that don't.

- /uses: Mac mini M1, Samsung 32" curved, Bose QC Ultra
- /music: *Thirsty Curses*, *Policy of Discontent*

## Recommended (18)

"Named" means the page already mentions it; "suggested" means it fits.

| Page | Book or item | Kind | Style |
|---|---|---|---|
| did-you-run-this-code | *Structure and Interpretation of Computer Programs* (the Abelson quote) | named | float + cover |
| everybody-knows-alice | *Domain-Driven Design*, Evans | named | float + cover |
| everybody-knows-alice | *Alice's Adventures in Wonderland*, Tenniel edition (image credit) | named | inline |
| nobody-reviews-a-70-file-pr | *Accelerate*, Forsgren, Humble, Kim | suggested | float + cover |
| scanner-bot-honey-trap | *The Cuckoo's Egg*, Cliff Stoll | suggested | float + cover |
| a-20-year-side-project | *The Checklist Manifesto*, Gawande ("Checklists are a thing, Phil") | suggested | inline |
| php/index | *PHP & MySQL*, Jon Duckett | suggested | float + cover |
| php/tools | *Pro Git* (keep the free link, add print) | named | inline |
| php/tools | *The Linux Command Line*, Shotts | suggested | float + cover |
| php/client-server | *Weaving the Web*, Berners-Lee (the NeXT server aside) | suggested | float + cover |
| php/anatomy-of-a-url | *The Art of Deception*, Mitnick (the phishing trick) | suggested | inline |
| php/dns | *Where Wizards Stay Up Late* (the HOSTS.TXT aside) | suggested | inline |
| projects | ~~*Hypermedia Systems*, Carson Gross~~ (no) | suggested | inline |
| music | Vic Firth SD2 Bolero sticks | named | inline |
| draft: the-mastermind-group | *The Elements of Style* (float), plus inline on Tufte, Tog, Nielsen, Sivers, Greene | named | float + inline |
| draft: you-and-me-buddy | *Getting Things Done*, David Allen | named | float + cover |
| draft: where-the-seams-are | *Working Effectively with Legacy Code*, Feathers | suggested | inline |
| draft: learn-to-love-process-nerds | *The Phoenix Project* | suggested | inline |

## Maybe

Reviewed 2026-12-03: all turned down except the Greenspun link. The section
stays for new maybes later.

- (no) php/request-and-response: *HTTP: The Definitive Guide*
- (no) php/forms: *Programming PHP* (Lerdorf co-wrote it; ties to the PHP/FI aside)
- (no) music: Pearl JG16 Jungle Gig adapter (or save it for the gig guide);
  *Stick Control* (float); Janis Ian, *Between the Lines*
- (no) work: *Modernizing Legacy Applications in PHP*, Paul M. Jones (fits, but
  sits next to the sales pitch)
- (no) uses: Nielsen, *Designing Web Usability* (duplicates the mastermind pick)
- (no) PR/ticket series: *User Story Mapping* (Patton) on the ticket post;
  *Continuous Delivery* on feature flags
- static-site-comments (done, linked to philip.greenspun.com/panda, no affiliate): Greenspun, *Philip and Alex's Guide to Web
  Publishing* (1999; may not be on Amazon)
- (no) php/reading-the-examples: *The Thrilling Adventures of Lovelace and
  Babbage*, Padua

## Leave clean

- you-are-not-your-brain: no books named. If ever: *A Technique for
  Producing Ideas* (Young). Not the same-titled clinical self-help book.
- The ADHD drafts, say-it-once, about.

## Nothing fits

Home, blog, colophon, html-is-fun-again, contact, now; PHP vocabulary,
query-strings, content-types, cookies, whats-in-the-middle.
