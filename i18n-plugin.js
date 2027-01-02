/**
 * Makes on-screen English text translatable without touching each screen.
 * `<T>Follow</T>` becomes `<T>{tr('Follow')}</T>`, and `Replying to {name}` becomes `tr('Replying to {0}', [name])`,
 * so each language can order the words its own way. The English text is the key into i18n/app/text.
 * Only text places are changed (see PROP and CALL); ids, comparisons and values sent to the server are left alone.
 * For text the plugin cannot see, such as a value from a list, call tr() by hand.
 */
const nodePath = require('path');

const PROP = /^(title|label|placeholder|subtitle|sub|body|heading|text|note|message|detail|details|description|desc|hint|caption|action|aria-label|accessibilityLabel|accessibilityHint|empty\w*|cta|section|confirm\w*|question|answer|unit|alt|aria-valuetext|aria-description|fallback\w*|helper|info|tagline|status\w*Text|\w+(Title|Label|Text|Message|Msg|Body|Hint|Placeholder))$/;
const CALL = /^(alert|showInfliqAlert|showInfliqToast|toast|setError\w*|setMsg|setMessage|setErrorMsg|setNotice|friendlyError|gate|requireAuth|btn|link|row|notify)$/;
const SERVER = /(^|\.)(\w*[aA]pi|http|apiClient|console|fetch|logger)(\.|$)/;
// A label held in a variable, such as {tab} or {item.label}, is looked up when it is drawn. Text people wrote is left alone.
const SHOWN = /^(l|tab|label|title|subtitle|option|opt|category|cat|chip|sort|sortBy|filter|status|detail|description|desc|hint|reason|badge|action|role|feature|perk|benefit|headline|placeholder|note|error|err|problem|bad|toast|days|when)$/;
const WRITTEN = /^(p|post|posts?|video|v|event|ev|e|d|debate|g|group|community|story|user|u|track|m|msg|draft|n|notification|song|a|author|creator|c|comment|profile|cur|short)$/;
const letters = /\p{L}{2}|^\p{L}$/u;
const isId = (s) => /^(#|https?:|\/|\.|[a-z0-9]+([-_/.:][\w./:-]*)?$|[a-z]+[A-Z]\w*$|rgba?\()/.test(s.trim());

// A sentence or a label of several words, such as "Ready to download". A single word may be a value the code compares.
const isProse = (s) => s !== s.toUpperCase() && /^\p{Lu}[^{}<>=;]*\s\p{L}/u.test(s.trim()) && !/^(Bearer|DMSans|Inter)(\b|_)/.test(s);
const isWord = (s) => s !== s.toUpperCase() && /^\p{Lu}[\p{L}-]+$/u.test(s.trim());

module.exports = function i18n({ types: t }, opts = {}) {
  const note = opts.collect || (() => {});
  const MARK = Symbol('tr');
  const call = (st, key, vals) => {
    note(key, st.filename); st.used = true;
    const n = t.callExpression(t.identifier('_tr'), [t.stringLiteral(key), ...(vals && vals.length ? [t.arrayExpression(vals)] : [])]);
    n[MARK] = true; return n;
  };
  // Leading and trailing spaces stay outside the key.
  const plain = (st, s, loose) => {
    const core = s.trim(); if (!letters.test(core) || (!loose && isId(core))) return null;
    const n = call(st, core.replace(/\s+/g, ' ')); const a = s.match(/^\s*/)[0], b = s.match(/\s*$/)[0];
    let out = n; if (a) out = t.binaryExpression('+', t.stringLiteral(a), out); if (b) out = t.binaryExpression('+', out, t.stringLiteral(b));
    out[MARK] = true; return out;
  };
  const wrap = (st, n, loose) => {
    if (!n || n[MARK]) return n;
    if ((t.isIdentifier(n) && SHOWN.test(n.name)) || ((t.isMemberExpression(n) || t.isOptionalMemberExpression(n)) && !n.computed && SHOWN.test(nameOf(n.property)) && !WRITTEN.test(nameOf(n.object)))) {
      if (!st.jsx) return n;
      st.used = true; const c = t.callExpression(t.identifier('_tr'), [n]); c[MARK] = true; return c;
    }
    if (t.isStringLiteral(n)) return plain(st, n.value, loose) || n;
    if (t.isTemplateLiteral(n)) {
      if (!n.expressions.length) return plain(st, n.quasis[0].value.cooked, loose) || n;
      const words = n.quasis.map((q) => q.value.cooked).join(' ');
      if (!letters.test(words) || /^(https?:|\/|#|@?$)/.test(n.quasis[0].value.cooked.trim()) && !/\s\p{L}/u.test(words)) return n;
      const key = n.quasis.map((q, i) => q.value.cooked + (i < n.expressions.length ? `{${i}}` : '')).join('');
      const a = key.match(/^\s*/)[0], b = key.match(/\s*$/)[0];
      let out = call(st, key.trim(), n.expressions.map((x) => wrap(st, x, false))); if (a) out = t.binaryExpression('+', t.stringLiteral(a), out); if (b) out = t.binaryExpression('+', out, t.stringLiteral(b));
      out[MARK] = true; return out;
    }
    if (t.isConditionalExpression(n)) { n.consequent = wrap(st, n.consequent, loose); n.alternate = wrap(st, n.alternate, loose); }
    else if (t.isLogicalExpression(n)) { if (n.operator !== '&&') n.left = wrap(st, n.left, loose); n.right = wrap(st, n.right, loose); }
    else if (t.isBinaryExpression(n) && n.operator === '+') { n.left = wrap(st, n.left, loose); n.right = wrap(st, n.right, loose); }
    else if (t.isTSAsExpression(n) || t.isParenthesizedExpression(n)) n.expression = wrap(st, n.expression, loose);
    return n;
  };
  const nameOf = (n) => (t.isIdentifier(n) || t.isJSXIdentifier(n) ? n.name : t.isStringLiteral(n) ? n.value : t.isMemberExpression(n) ? nameOf(n.property) : '');
  const full = (n) => (t.isMemberExpression(n) ? `${full(n.object)}.${nameOf(n.property)}` : t.isCallExpression(n) ? full(n.callee) : nameOf(n));
  const toServer = (p) => !!p.findParent((x) => x.isCallExpression() && SERVER.test(full(x.node.callee)));
  // JSX drops line breaks and the spaces around them.
  const clean = (s) => s.split(/\r\n|\n|\r/).map((l, i, all) => { let x = l.replace(/\t/g, ' '); if (i) x = x.replace(/^ +/, ''); if (i < all.length - 1) x = x.replace(/ +$/, ''); return x; }).filter(Boolean).join(' ');

  const visitor = {
    'JSXElement|JSXFragment': { exit(path, st) {
      const kids = path.node.children.filter((k) => !(t.isJSXText(k) && !clean(k.value)) && !(t.isJSXExpressionContainer(k) && t.isJSXEmptyExpression(k.expression)));
      const texts = kids.filter((k) => t.isJSXText(k) && letters.test(k.value));
      if (!texts.length) { st.jsx = true; for (const k of kids) if (t.isJSXExpressionContainer(k)) k.expression = wrap(st, k.expression, false); st.jsx = false; return; }
      const vals = []; let key = ''; st.jsx = true;
      for (const k of kids) {
        if (t.isJSXText(k)) key += clean(k.value).replace(/&(\w+|#\d+);/g, (m) => m);
        else if (t.isJSXExpressionContainer(k) && t.isStringLiteral(k.expression)) key += k.expression.value;
        else { key += `{${vals.length}}`; vals.push(t.isJSXExpressionContainer(k) ? wrap(st, k.expression, false) : t.isJSXSpreadChild(k) ? k.expression : k); }
      }
      st.jsx = false; const a = key.match(/^\s*/)[0], b = key.match(/\s*$/)[0]; const c = call(st, key.trim().replace(/\s+/g, ' '), vals);
      path.node.children = [...(a ? [t.jsxExpressionContainer(t.stringLiteral(a))] : []), t.jsxExpressionContainer(c), ...(b ? [t.jsxExpressionContainer(t.stringLiteral(b))] : [])];
    } },
    'ArrayExpression|ReturnStatement|ArrowFunctionExpression|ObjectExpression'(path, st) {
      if (toServer(path) || path.findParent((x) => x.isThrowStatement() || x.isImportDeclaration())) return;
      const n = path.node; const go = (x) => {
        if (!x || x[MARK]) return x;
        if (t.isStringLiteral(x)) return isProse(x.value) ? wrap(st, x, false) : x;
        if (t.isTemplateLiteral(x)) return isProse(x.quasis[0].value.cooked + 'x x') && /^\p{Lu}\p{L}* /u.test(x.quasis[0].value.cooked) ? wrap(st, x, false) : x;
        if (t.isConditionalExpression(x)) { x.consequent = go(x.consequent); x.alternate = go(x.alternate); }
        else if (t.isLogicalExpression(x)) x.right = go(x.right);
        return x;
      };
      if (t.isReturnStatement(n)) { n.argument = go(n.argument); return; }
      if (t.isArrowFunctionExpression(n)) { if (!t.isBlockStatement(n.body)) n.body = go(n.body); return; }
      if (t.isObjectExpression(n)) {
        // { ready: 'Ready', failed: 'Failed' }: every value is a label.
        const ps = n.properties; const labels = ps.length > 1 && ps.every((p) => t.isObjectProperty(p) && t.isStringLiteral(p.value) && (isWord(p.value.value) || isProse(p.value.value)) && !/^(name|city|country|type|id|location|family\w*|font\w*|\w+Name|regular|bold)$/.test(nameOf(p.key)));
        for (const p of ps) if (t.isObjectProperty(p) && !/^(name|city|country|location|region|font\w*|\w+Name|words|keywords|url|src|uri|href)$/.test(nameOf(p.key))) p.value = labels ? wrap(st, p.value, false) : go(p.value);
        return;
      }
      // ['female', 'Female']: an id followed by its label.
      const pair = n.elements.length > 1 && t.isArrayExpression(path.parent) && t.isStringLiteral(n.elements[0]) && isId(n.elements[0].value) && t.isStringLiteral(n.elements[1]) && isWord(n.elements[1].value);
      n.elements = n.elements.map((x, i) => (pair && i === 1 ? wrap(st, x, false) : x && !t.isSpreadElement(x) ? go(x) : x));
    },
    JSXAttribute(path, st) {
      const n = path.node; if (!PROP.test(nameOf(n.name)) || !n.value) return;
      if (t.isStringLiteral(n.value)) { const w = wrap(st, n.value, /\s/.test(n.value.value)); if (w !== n.value) n.value = t.jsxExpressionContainer(w); }
      else if (t.isJSXExpressionContainer(n.value)) { st.jsx = /^[a-z]|^T$/.test(nameOf(path.parent.name)) || /^(aria-label|accessibilityLabel|placeholder)$/.test(nameOf(n.name)); n.value.expression = wrap(st, n.value.expression, false); st.jsx = false; }
    },
    ObjectProperty(path, st) { if (!path.node.computed && PROP.test(nameOf(path.node.key)) && !path.parentPath.isObjectPattern() && !toServer(path)) path.node.value = wrap(st, path.node.value, false); },
    // s.label === 'Posts': the label was translated where it was made, so the other side is too.
    BinaryExpression(path, st) {
      const n = path.node; if (!/^[!=]==?$/.test(n.operator) || n[MARK]) return;
      for (const [x, y] of [['left', 'right'], ['right', 'left']]) if (/^(label|title)$/.test(nameOf(n[x])) && t.isStringLiteral(n[y])) n[y] = wrap(st, n[y], false);
    },
    AssignmentPattern(path, st) { if (PROP.test(nameOf(path.node.left))) path.node.right = wrap(st, path.node.right, false); },
    VariableDeclarator(path, st) { if (path.node.init && PROP.test(nameOf(path.node.id))) path.node.init = wrap(st, path.node.init, false); },
    AssignmentExpression(path, st) { if (path.node.operator === '=' && PROP.test(nameOf(path.node.left))) path.node.right = wrap(st, path.node.right, false); },
    'CallExpression|NewExpression'(path, st) {
      // Dates and numbers follow the chosen language too.
      const c = path.node.callee; const first = path.node.arguments[0];
      if ((/^toLocale(Date|Time)?String$/.test(nameOf(c)) || /^Intl\.(DateTime|Number)Format$/.test(full(c))) && (!first || (t.isIdentifier(first) && first.name === 'undefined') || (t.isArrayExpression(first) && !first.elements.length))) {
        st.locale = true; path.node.arguments[0] = t.identifier('_locale'); return;
      }
      if (!path.isCallExpression()) return;
      const nm = full(path.node.callee); if (path.node[MARK] || !(CALL.test(nm.split('.').pop()) || /^toast(\.|$)/.test(nm)) || SERVER.test(nm)) return;
      path.node.arguments = path.node.arguments.map((x) => wrap(st, x, false));
    },
  };
  return {
    name: 'i18n',
    visitor: { Program(path, st) {
      const f = (st.filename || '').replace(/\\/g, '/');
      if (!f || /node_modules|\/i18n\/|__tests__|\/(events|feedPosts)\.ts$|chatSecurity|screenshotProtection/.test(f)) return;
      const s = { filename: f, used: false }; path.traverse(visitor, s);
      if (!s.used && !s.locale) return;
      let from = nodePath.relative(nodePath.dirname(f), opts.runtime).replace(/\\/g, '/'); if (!from.startsWith('.')) from = `./${from}`;
      path.unshiftContainer('body', t.importDeclaration([t.importSpecifier(t.identifier('_tr'), t.identifier('tr')), t.importSpecifier(t.identifier('_locale'), t.identifier('locale'))], t.stringLiteral(from)));
    } },
  };
};
