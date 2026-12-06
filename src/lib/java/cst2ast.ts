import type {
  AstNode,
  CstNode,
  JavaBooleanValue,
  JavaCharValue,
  JavaDoubleValue,
  JavaFloatValue,
  JavaIntValue,
  JavaLongValue,
} from '../state/types'

function conversionError(_node: CstNode, reason: string) {
  return new Error(reason)
}

export function checkForParseErrors(node: CstNode) {
  if (node.isError) {
    throw conversionError(node, 'Syntaxfehler')
  }
  for (const child of node.children) {
    checkForParseErrors(child)
  }
}

export function cst2ast(node: CstNode): AstNode {
  if (node.isError) {
    throw 'Interner Systemfehler: Eingabe zuerst auf Fehler prüfen'
  }
  if (node.name == 'TopLevelExpression') {
    if (node.children.length != 1) {
      throw 'Interner Systemfehler: gültiger Ausdruck muss genau ein Kind haben'
    }
    return cst2ast(node.children[0])
  } else if (node.name == 'UnaryExpression') {
    const [opNode, operand] = node.children
    const op = opNode.text
    if (op == '+' || op == '-') {
      if (operand.name == 'IntegerLiteral') {
        return {
          kind: 'literal',
          value: parseIntegerLiteral(operand, op == '-'),
        }
      }
      return { kind: 'unary', op, operand: cst2ast(operand) }
    }
    if (op == '!') {
      return { kind: 'unary', op, operand: cst2ast(operand) }
    }
    if (op == '~') {
      return { kind: 'unary', op, operand: cst2ast(operand) }
    }
    throw conversionError(node, 'Unbekannter unärer Operator')
  } else if (node.name == 'IntegerLiteral') {
    return { kind: 'literal', value: parseIntegerLiteral(node) }
  } else if (node.name == 'FloatingPointLiteral') {
    return { kind: 'literal', value: parseFloatingPointLiteral(node) }
  } else if (node.name == 'BooleanLiteral') {
    return { kind: 'literal', value: parseBooleanLiteral(node) }
  } else if (node.name == 'CharacterLiteral') {
    return { kind: 'literal', value: parseCharacterLiteral(node) }
  } else if (node.name == 'StringLiteral') {
    return { kind: 'string-literal', value: parseStringLiteral(node) }
  } else if (node.name == 'null') {
    return { kind: 'literal', value: { type: 'null', value: null } }
  } else if (node.name == 'MethodInvocation') {
    const firstChild = node.children[0]
    const owner: AstNode =
      firstChild.name == 'MethodName' ? { kind: 'this' } : cst2ast(firstChild)
    const name = node.children.find((c) => c.name == 'MethodName')!.text
    const arglist = node.children.find((c) => c.name == 'ArgumentList')!
    const args = []
    for (const child of arglist.children) {
      if (child.name == '(' || child.name == ')' || child.name == ',') continue
      args.push(cst2ast(child))
    }
    return { kind: 'invoke', owner, name, args }
  } else if (node.name == 'CastExpression') {
    const [, typeNode, , operandNode] = node.children
    const type = typeNode.text
    if (
      type != 'boolean' &&
      type != 'byte' &&
      type != 'short' &&
      type != 'char' &&
      type != 'int' &&
      type != 'long' &&
      type != 'float' &&
      type != 'double'
    ) {
      throw conversionError(node, 'Ungültiger Cast-Typ')
    }
    return { kind: 'cast', type, operand: cst2ast(operandNode) }
  } else if (node.name == 'ParenthesizedExpression') {
    return cst2ast(node.children[1])
  } else if (node.name == 'BinaryExpression') {
    const [left, op, right] = node.children
    const operator = op.text
    if (
      operator != '+' &&
      operator != '-' &&
      operator != '*' &&
      operator != '/' &&
      operator != '%' &&
      operator != '||' &&
      operator != '&&' &&
      operator != '==' &&
      operator != '<<' &&
      operator != '>>' &&
      operator != '>>>' &&
      operator != '|' &&
      operator != '&' &&
      operator != '^' &&
      operator != '!=' &&
      operator != '<' &&
      operator != '>' &&
      operator != '>=' &&
      operator != '<='
    ) {
      throw conversionError(
        node,
        `Operator "${operator}" wird noch nicht unterstützt`,
      )
    }
    return {
      kind: 'binary',
      op: operator,
      left: cst2ast(left),
      right: cst2ast(right),
    }
  } else if (node.name == 'Identifier') {
    return { kind: 'identifier', name: node.text }
  } else if (node.name == 'TernaryExpression') {
    return {
      kind: 'ternary',
      condition: cst2ast(node.children[0]),
      left: cst2ast(node.children[2]),
      right: cst2ast(node.children[4]),
    }
  } else if (node.name == 'AssignmentExpression') {
    const [LHS, opNode, val] = node.children
    const lval = cst2ast(LHS)
    if (lval.kind != 'identifier' && lval.kind != 'index') {
      throw conversionError(
        LHS,
        'Unerwarteter Ausdruck: linke Seite der Zuweisung ungültig',
      )
    }
    const op = opNode.text
    if (
      op != '=' &&
      op != '-=' &&
      op != '+=' &&
      op != '*=' &&
      op != '/=' &&
      op != '%=' &&
      op != '&=' &&
      op != '|=' &&
      op != '^=' &&
      op != '<<=' &&
      op != '>>=' &&
      op != '>>>='
    ) {
      throw conversionError(
        node,
        `Operator "${op}" wird noch nicht unterstützt`,
      )
    }
    return {
      kind: 'assign',
      lval,
      op,
      value: cst2ast(val),
    }
  } else if (node.name == 'UpdateExpression') {
    const opNode = node.children.find((c) => c.text == '++' || c.text == '--')
    const target = node.children.find((c) => c != opNode)
    const lval = target && cst2ast(target)
    if (!lval || (lval.kind != 'index' && lval.kind != 'identifier')) {
      throw conversionError(node, `Ungültiges Inkrementziel`)
    }
    return {
      kind: 'update',
      lval,
      op: opNode?.text as '++' | '--',
      prefix: node.children[0] == opNode,
    }
  } else if (node.name == 'ArrayAccess') {
    const [base, , index] = node.children
    return { kind: 'index', array: cst2ast(base), index: cst2ast(index) }
  } else if (node.name == 'FieldAccess') {
    const [base, , fieldNode] = node.children
    // for the future
    // if (base.name == 'super' || fieldNode.name == 'this') {
    //   throw conversionError(
    //     node,
    //     'super/this an dieser Stelle nicht unterstützt',
    //   )
    // }
    return { kind: 'field', target: cst2ast(base), name: fieldNode.text }
  } else if (node.name == 'this') {
    return { kind: 'this' }
  } else if (node.name == 'InstanceofExpression') {
    const [expression, , typeNode] = node.children
    return {
      kind: 'instanceof',
      expression: cst2ast(expression),
      className: typeNode.text,
    }
  }
  throw 'Interner Systemfehler: nicht unterstützter Ausdruck, ' + node.name
}

const radixPrefix = {
  2: '0b',
  8: '0o',
  10: '',
  16: '0x',
}

const radixPattern = {
  2: /^[01]+$/,
  8: /^[0-7]+$/,
  10: /^[0-9]+$/,
  16: /^[0-9a-fA-F]+$/,
}

function integerOverflowMessage(isLong: boolean) {
  if (isLong) {
    return 'Ganzzahl zu groß: Der Wert überschreitet den Wertebereich von long (-9.223.372.036.854.775.808 bis 9.223.372.036.854.775.807).'
  }
  return 'Ganzzahl zu groß: Der Wert überschreitet den Wertebereich von int (-2.147.483.648 bis 2.147.483.647). Verwende für größere Werte ein long-Literal mit dem Suffix L.'
}

function parseIntegerLiteral(
  node: CstNode,
  minus: boolean = false,
): JavaIntValue | JavaLongValue {
  const raw = node.text
  const isLong = /[lL]$/.test(raw)
  const body = isLong ? raw.slice(0, -1) : raw

  let radix: 2 | 8 | 10 | 16
  let digits: string

  if (/^0[xX]/.test(body)) {
    radix = 16
    digits = body.slice(2)
  } else if (/^0[bB]/.test(body)) {
    radix = 2
    digits = body.slice(2)
  } else {
    const compact = body.replace(/_/g, '')
    if (compact === '0') {
      radix = 10
      digits = '0'
    } else if (compact.startsWith('0')) {
      radix = 8
      digits = compact.slice(1)
    } else {
      radix = 10
      digits = compact
    }
  }
  digits = digits.replace(/_/g, '')
  if (digits.length === 0) {
    throw 'Interner Systemfehler: keine Ziffern'
  }
  if (!radixPattern[radix].test(digits)) {
    // the famous case is 08, that the grammar is not handling
    throw conversionError(node, 'Unzulässige Ziffer im Ganzzahlliteral')
  }

  const magnitude = BigInt(radixPrefix[radix] + digits)
  const bits = isLong ? 64 : 32
  const signedMaximum = (1n << BigInt(bits - 1)) - 1n
  const unsignedMaximum = (1n << BigInt(bits)) - 1n
  if (radix == 10) {
    const decimalmaximum = minus ? 1n << BigInt(bits - 1) : signedMaximum
    if (magnitude > decimalmaximum) {
      throw conversionError(node, integerOverflowMessage(isLong))
    }
  } else if (magnitude > unsignedMaximum) {
    throw conversionError(node, integerOverflowMessage(isLong))
  }

  const signed = BigInt.asIntN(bits, minus ? -magnitude : magnitude)
  if (isLong) return { type: 'long', value: signed.toString() }

  return { type: 'int', value: Number(signed) }
}

function isZeroLiteralText(body: string) {
  let significand: string
  if (/^0[xX]/.test(body)) {
    const pIndex = body.search(/[pP]/)
    significand = (pIndex == -1 ? body : body.slice(0, pIndex)).replace(
      /^0[xX]/,
      '',
    )
  } else {
    significand = body.split(/[eE]/)[0]
  }
  return significand.replace(/[._]/g, '').replace(/^0+/, '') === ''
}

function parseFloatingPointLiteral(
  node: CstNode,
): JavaFloatValue | JavaDoubleValue {
  const raw = node.text
  const isFloat = /[fF]$/.test(raw)
  const body = /[fFdD]$/.test(raw) ? raw.slice(0, -1) : raw
  const isHex = body.startsWith('0x') || body.startsWith('0X')
  const value = isHex ? parseHexFloat(body) : Number(body.replace(/_/g, ''))
  const isZero = isZeroLiteralText(body)

  if (isFloat) {
    const rounded = Math.fround(value)
    if (!Number.isFinite(rounded)) {
      throw conversionError(node, 'Gleitkommazahl zu groß')
    }
    if (rounded == 0 && !isZero) {
      throw conversionError(node, 'Gleitkommazahl zu klein')
    }
    return { type: 'float', value: rounded }
  }
  if (!Number.isFinite(value)) {
    throw conversionError(node, 'Gleitkommazahl zu groß')
  }
  if (value == 0 && !isZero) {
    throw conversionError(node, 'Gleitkommazahl zu klein')
  }
  return { type: 'double', value }
}

// some really convoluted thing, but seems to be necessary
// = m * 2^p
// [AI generated]
function doubleFromMantissa(m: bigint, p: number) {
  if (m === 0n) return 0
  const bits = m.toString(2).length
  const exp = p + bits - 1
  if (exp >= 1024) return Infinity

  if (exp >= -1022) {
    // normal range: round to 53 significant bits, half to even
    const drop = bits - 53
    if (drop <= 0) {
      return Number(m << BigInt(-drop)) * 2 ** (exp - 52)
    }
    const shift = BigInt(drop)
    const q = m >> shift
    const r = m & ((1n << shift) - 1n)
    const half = 1n << (shift - 1n)
    let rounded = r > half ? q + 1n : r < half ? q : q % 2n == 0n ? q : q + 1n
    if (rounded >= 1n << 53n) {
      if (exp == 1023) return Infinity
      rounded >>= 1n
      return Number(rounded) * 2 ** (exp + 1 - 52)
    }
    return Number(rounded) * 2 ** (exp - 52)
  }

  // subnormal /zero, result is an integer multiple of 2^-1074
  const t = p + 1074
  let i: bigint
  if (t >= 0) {
    i = m << BigInt(t)
  } else {
    const shift = BigInt(-t)
    if (shift > bits + 1) return 0
    const q = m >> shift
    const r = m & ((1n << shift) - 1n)
    const half = 1n << (shift - 1n)
    i = r > half ? q + 1n : r < half ? q : q % 2n == 0n ? q : q + 1n
  }
  if (i >= 1n << 52n) return 2 ** -1022
  if (i == 0n) return 0
  return Number(i) * 2 ** -1074
}

// damn, what a rare and exotic feature
function parseHexFloat(body: string): number {
  const exponentMatch = /[pP]([+-]?[0-9_]+)$/.exec(body)
  if (!exponentMatch) {
    throw 'Interner Systemfehler: Hex-Exponent fehlt'
  }
  const exponent = parseInt(exponentMatch[1].replace(/_/g, ''), 10)
  const significand = body
    .slice(0, exponentMatch.index)
    .replace(/^0[xX]/, '')
    .replace(/_/g, '')
  const dotIndex = significand.indexOf('.')
  const integerPart =
    dotIndex == -1 ? significand : significand.slice(0, dotIndex)
  const fractionPart = dotIndex == -1 ? '' : significand.slice(dotIndex + 1)
  if (integerPart.length + fractionPart.length == 0) {
    throw 'Interner Systemfehler: keine Mantissen-Ziffern'
  }
  const m = BigInt('0x' + integerPart + fractionPart)
  return doubleFromMantissa(m, exponent - 4 * fractionPart.length)
}

const simpleEscapes: Record<string, number> = {
  b: 8,
  t: 9,
  n: 10,
  f: 12,
  r: 13,
  '"': 34,
  "'": 39,
  '\\': 92,
}

function unescape(text: string): string {
  let result = ''
  let i = 0
  while (i < text.length) {
    const current = text[i]
    if (current != '\\') {
      result += current
      i += 1
      continue
    }
    const next = text[i + 1]
    if (next == undefined) throw new Error('Unzulässiges Escapezeichen')
    if (/[0-7]/.test(next)) {
      const maxDigits = next <= '3' ? 3 : 2
      let code = 0
      let count = 0
      while (count < maxDigits && /[0-7]/.test(text[i + 1 + count])) {
        code = code * 8 + text.charCodeAt(i + 1 + count) - 48
        count += 1
      }
      result += String.fromCharCode(code)
      i += count + 1
    } else if (next in simpleEscapes) {
      result += String.fromCharCode(simpleEscapes[next])
      i += 2
    } else if (next == 'u') {
      let j = i + 1
      while (j < text.length && text[j] == 'u') j += 1
      const hex = text.slice(j, j + 4)
      if (!/^[0-9a-fA-F]{4}$/.test(hex))
        throw new Error('Unzulässiges Escapezeichen')
      result += String.fromCharCode(parseInt(hex, 16))
      i = j + 4
    } else {
      throw new Error('Unzulässiges Escapezeichen')
    }
  }
  return result
}

function parseCharacterLiteral(node: CstNode): JavaCharValue {
  const raw = node.text
  if (raw.length < 2 || raw[0] != "'" || raw[raw.length - 1] != "'") {
    throw conversionError(node, 'Nicht geschlossenes Zeichenliteral')
  }
  const decoded = unescape(raw.slice(1, -1))
  if (decoded.length == 0) {
    throw conversionError(node, 'Leeres Zeichenliteral')
  }
  if (decoded.length != 1) {
    throw conversionError(
      node,
      'Zeichenliteral enthält mehrere UTF-16-Codeeinheiten',
    )
  }
  return { type: 'char', value: decoded.charCodeAt(0) }
}

function parseStringLiteral(node: CstNode): string {
  const raw = node.text
  if (raw.length < 2 || raw[0] != '"' || raw[raw.length - 1] != '"') {
    throw conversionError(node, 'Nicht abgeschlossene Zeichenfolge')
  }
  return unescape(raw.slice(1, -1))
}

function parseBooleanLiteral(node: CstNode): JavaBooleanValue {
  const raw = node.text
  if (raw == 'true') return { type: 'boolean', value: true }
  if (raw == 'false') return { type: 'boolean', value: false }
  throw 'Interner Systemfehler: ungültiges Boolean-Literal'
}
