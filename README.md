# Khoj

Search your own notes. The answer has to come from them.

## Run

Needs Node 22 and local Postgres 16.

```bash
createdb khoj
npm install
npm run seed
npm run dev
```

- Client: http://localhost:5178
- API: http://localhost:8791

Demo: open `/login` and click **Use demo login**. Credentials are `nia@khoj.local` / `khoj-demo`.

Optional: set `GEMINI_API_KEY` to turn matching passages into a short answer. Without the key, Khoj still returns the passages.

```bash
npm test
npm run build
npm start
```

## Docs

- [Product spec](docs/PRODUCT.md)
- [Architecture](docs/ARCHITECTURE.md)
