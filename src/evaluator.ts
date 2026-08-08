import { HttpError } from "./middleware/errorHandler";

const MAX_EXPRESSION_LENGTH = 200;

/** Everything an arithmetic expression may contain, post-normalization. */
const ALLOWED_CHARACTERS = /^[0-9+\-*/%(). \t]*$/;

type Token =
  | { kind: "number"; value: number }
  | { kind: "operator"; value: "+" | "-" | "*" | "/" | "%" }
  | { kind: "lparen" }
  | { kind: "rparen" };

function invalid(reason: string): HttpError {
  return new HttpError(400, `Invalid expression: ${reason}`);
}

/** Accepts the calculator UI's symbols as aliases for ASCII operators. */
function normalize(expression: string): string {
  return expression.replaceAll("×", "*").replaceAll("÷", "/").replaceAll("−", "-");
}

function tokenize(expression: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < expression.length) {
    const char = expression[i] as string;

    if (/\s/.test(char)) {
      i += 1;
    } else if (/[0-9.]/.test(char)) {
      let text = "";
      while (i < expression.length && /[0-9.]/.test(expression[i] as string)) {
        text += expression[i];
        i += 1;
      }
      const value = Number(text);
      if (!Number.isFinite(value) || (text.match(/\./g) ?? []).length > 1) {
        throw invalid(`malformed number "${text}"`);
      }
      tokens.push({ kind: "number", value });
    } else if (char === "+" || char === "-" || char === "*" || char === "/" || char === "%") {
      tokens.push({ kind: "operator", value: char });
      i += 1;
    } else if (char === "(") {
      tokens.push({ kind: "lparen" });
      i += 1;
    } else if (char === ")") {
      tokens.push({ kind: "rparen" });
      i += 1;
    } else {
      throw invalid(`unexpected character "${char}"`);
    }
  }

  return tokens;
}

/**
 * Recursive-descent parser/evaluator:
 *   expr   := term (('+' | '-') term)*
 *   term   := factor (('*' | '/' | '%') factor)*
 *   factor := ('+' | '-') factor | number | '(' expr ')'
 */
class Evaluator {
  private position = 0;

  constructor(private readonly tokens: Token[]) {}

  evaluate(): number {
    const result = this.parseExpression();
    if (this.position < this.tokens.length) {
      throw invalid("unexpected trailing tokens");
    }
    return result;
  }

  private peek(): Token | undefined {
    return this.tokens[this.position];
  }

  private parseExpression(): number {
    let value = this.parseTerm();
    for (let token = this.peek(); token?.kind === "operator"; token = this.peek()) {
      if (token.value !== "+" && token.value !== "-") {
        break;
      }
      this.position += 1;
      const rhs = this.parseTerm();
      value = token.value === "+" ? value + rhs : value - rhs;
    }
    return value;
  }

  private parseTerm(): number {
    let value = this.parseFactor();
    for (let token = this.peek(); token?.kind === "operator"; token = this.peek()) {
      if (token.value !== "*" && token.value !== "/" && token.value !== "%") {
        break;
      }
      this.position += 1;
      const rhs = this.parseFactor();
      if ((token.value === "/" || token.value === "%") && rhs === 0) {
        throw invalid("division by zero");
      }
      value = token.value === "*" ? value * rhs : token.value === "/" ? value / rhs : value % rhs;
    }
    return value;
  }

  private parseFactor(): number {
    const token = this.peek();
    if (token === undefined) {
      throw invalid("unexpected end of expression");
    }

    if (token.kind === "operator" && (token.value === "+" || token.value === "-")) {
      this.position += 1;
      const value = this.parseFactor();
      return token.value === "-" ? -value : value;
    }

    if (token.kind === "number") {
      this.position += 1;
      return token.value;
    }

    if (token.kind === "lparen") {
      this.position += 1;
      const value = this.parseExpression();
      if (this.peek()?.kind !== "rparen") {
        throw invalid("missing closing parenthesis");
      }
      this.position += 1;
      return value;
    }

    throw invalid("unexpected token");
  }
}

/**
 * Safely evaluates an arithmetic expression (+ - * / %, parentheses,
 * unary minus). Throws HttpError(400) on any invalid input.
 */
export function evaluateExpression(raw: unknown): number {
  if (typeof raw !== "string") {
    throw invalid("expression must be a string");
  }
  const expression = normalize(raw).trim();
  if (expression.length === 0) {
    throw invalid("expression is empty");
  }
  if (expression.length > MAX_EXPRESSION_LENGTH) {
    throw invalid(`expression exceeds ${MAX_EXPRESSION_LENGTH} characters`);
  }
  // Defense in depth: the tokenizer also rejects unknown input, but fail fast
  // on anything outside the arithmetic allowlist (incl. control characters).
  if (!ALLOWED_CHARACTERS.test(expression)) {
    throw invalid("contains unexpected characters");
  }

  const result = new Evaluator(tokenize(expression)).evaluate();
  if (!Number.isFinite(result)) {
    throw invalid("result is not a finite number");
  }
  return result;
}
