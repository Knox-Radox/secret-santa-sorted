# 🎁 Secret Santa, Sorted

Run a Christmas gift exchange for friends in different cities: set a budget, collect private wishlists, respect who shouldn't draw whom, and survive the friend who drops out late. No sign-ups.

<!-- VIDEO_LINK -->

![Revealing your giftee](docs/screenshots/giftee-reveal.png)

## The problem

When friends are spread across cities, a gift exchange lives in a group chat. Someone has to draw names (and ends up knowing everything), couples draw each other, wishlists are public, and one late dropout forces a redraw that spoils the surprise.

**For** friend groups, college batches, remote teams and families who can't pull names from a hat in the same room.

## How to use it

**Organizer**
1. Create an exchange with a name, budget and gift date.
2. Share the invite link.
3. Keep your organizer link to yourself.
4. Add pairs who shouldn't draw each other.
5. Draw names.

**Participant**
1. Open the invite link.
2. Add your name, city, wishlist and delivery note.
3. Bookmark your private link.
4. After the draw, unwrap your giftee.
5. Buy something within the budget and send it to their city.

## How the draw works

The draw is a bipartite matching problem: every giver needs exactly one receiver, avoiding themselves and excluded pairs. We use augmenting paths (Kuhn's algorithm) over shuffled candidate lists with a cryptographic random source.

The search is exhaustive, so it never gives up on a draw that exists. When none exists, the group of people it got stuck on has fewer possible receivers than members (Hall's theorem), and the app names them so the organizer knows which exclusion to remove.

![An impossible draw, explained](docs/screenshots/impossible-draw.png)

## Dropouts without spoilers

If Giver → **Dropped** → Receiver, the app changes as few pairs as possible:

1. **Splice:** the giver takes over the receiver (1 person changes).
2. **Swap:** if that pair is excluded, trade with one other pair (2 people change).
3. **Redraw:** only if neither works.

Affected people see a notice on their private page. The organizer only learns how many changed.

| Who | Sees |
|---|---|
| Organizer | names, cities, exclusions, whether a wishlist was added |
| Participant | names, cities, their own details, their own giftee |
| Your Secret Santa | your name, city, wishlist and delivery note |

Private links are random 144-bit tokens; only their SHA-256 hashes are stored.

## Architecture

```mermaid
flowchart LR
  B[Browser<br/>React + Vite] --> G[Amazon API Gateway<br/>HTTP API]
  G --> L[AWS Lambda<br/>Node.js 22<br/>API + draw engine]
  L --> D[(Amazon DynamoDB<br/>single table)]
```

The AWS resources are declared in [`template.yaml`](template.yaml) (AWS SAM). For local development, [`backend/local-server.mjs`](backend/local-server.mjs) serves the same Lambda handler using API Gateway HTTP API event shapes, against DynamoDB Local.

## Built with AWS

- **AWS Lambda** handler for the whole API
- **Amazon API Gateway** HTTP API and **Amazon DynamoDB** table, defined with **AWS SAM**
- **Amazon DynamoDB Local** for development
- **AWS SDK for JavaScript v3**
- **AWS SAM CLI** and **cfn-lint** to validate the template

## Run it locally

Needs Node.js 20+ and Docker (or Java with the DynamoDB Local download).

```bash
docker run -d -p 8000:8000 amazon/dynamodb-local
npm --prefix backend install && npm --prefix frontend install
npm run api     # terminal 1
npm run web     # terminal 2, then open http://localhost:5173
npm run seed    # optional sample exchange, prints private links
```

## Tests

```bash
npm test        # draw engine
npm run smoke   # end-to-end API check (API must be running)
```

## Roadmap

- Cloud hosting with `sam deploy` and AWS Amplify Hosting
- Email links and reminders with Amazon SES
- Optional Amazon Cognito sign-in
- Late joiners slotted into an existing draw

## AI tools

Built with the help of Claude Code.

## License

[MIT](LICENSE)
