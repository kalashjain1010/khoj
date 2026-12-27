# Khoj: product spec

Search your own notes. The answer has to come from them.

## Who it is for

One person with a pile of notes, specs, or meeting text. They sign in. Nobody else can read those documents.

## Rules

- A document is private to the signed-in user. Every read and write checks `user_id`.
- Search uses Postgres full text. The database ranks matches. The model does not invent a source.
- Ask retrieves passages first. If a model is on, it may only answer from those passages and must name the document.
- If the model is off, Khoj returns the matching passages.
- A question with no match gets no answer.

## Out of scope

Shared folders, PDF OCR, and public links.
