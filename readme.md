### How to run it locally?

```
git clone git@github.com:lucleray/website.git && cd website
pnpm install
pnpm dev
```

### Where is the text?

In the markdown files of `public`: `index.md` is the home page, and `about.md` is the page at `/about`. Each one is imported by its page in `pages`.

Agents that ask for markdown (`Accept: text/markdown`) get these files as they are, in place of the html. The pages are also listed in `llms.txt`, in `sitemap.xml` and in the markdown 404 (`pages/api/not-found.ts`).
