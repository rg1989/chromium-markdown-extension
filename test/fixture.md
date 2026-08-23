---
title: Markdown Lux Fixture
author: QA
version: 1.0
---

# Markdown Lux Fixture

Everything below exercises one rendering feature. If this page looks right, the pipeline works.

## Text formatting

**Bold**, *italic*, ~~strikethrough~~, `inline code`, [a link](https://example.com), and ==highlight==-ish `mark`.

> Blockquotes should have a left accent bar and card background.
> Second line continues the quote.

## Task lists

- [x] Render markdown in browser
- [x] Syntax highlighting
- [ ] World domination

## Tables

| Feature | Status | Notes |
|---------|:------:|-------|
| GFM tables | ✅ | alignment center |
| Math | ✅ | KaTeX |
| Diagrams | ✅ | Mermaid |

## Code blocks

```js
// Fibonacci with memoization
const memo = new Map();
function fib(n) {
  if (n <= 1) return n;
  if (memo.has(n)) return memo.get(n);
  const val = fib(n - 1) + fib(n - 2);
  memo.set(n, val);
  return val;
}
console.log(fib(42));
```

```python
def greet(name: str) -> str:
    """Say hello."""
    return f"Hello, {name}!"
```

## Diagram

```mermaid
graph TD
    A[Start] --> B{Ready?}
    B -->|Yes| C[Ship it]
    B -->|No| D[Keep building]
    D --> B
```

## Math

Inline math like $E = mc^2$ plus display math:

$$
\int_0^1 x^2 \, dx = \frac{1}{3}
$$

## Nested structure

1. First
   - Alpha
   - Beta
2. Second

### A deeper heading

---

*End of fixture.*
