//#region node_modules/@lit/reactive-element/development/css-tag.js
var e = globalThis, t = e.ShadowRoot && (e.ShadyCSS === void 0 || e.ShadyCSS.nativeShadow) && "adoptedStyleSheets" in Document.prototype && "replace" in CSSStyleSheet.prototype, n = Symbol(), r = /* @__PURE__ */ new WeakMap(), i = class {
	constructor(e, t, r) {
		if (this._$cssResult$ = !0, r !== n) throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");
		this.cssText = e, this._strings = t;
	}
	get styleSheet() {
		let e = this._styleSheet, n = this._strings;
		if (t && e === void 0) {
			let t = n !== void 0 && n.length === 1;
			t && (e = r.get(n)), e === void 0 && ((this._styleSheet = e = new CSSStyleSheet()).replaceSync(this.cssText), t && r.set(n, e));
		}
		return e;
	}
	toString() {
		return this.cssText;
	}
}, a = (e) => {
	if (e._$cssResult$ === !0) return e.cssText;
	if (typeof e == "number") return e;
	throw Error(`Value passed to 'css' function must be a 'css' function result: ${e}. Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.`);
}, o = (e) => new i(typeof e == "string" ? e : String(e), void 0, n), s = (e, ...t) => new i(e.length === 1 ? e[0] : t.reduce((t, n, r) => t + a(n) + e[r + 1], e[0]), e, n), c = (n, r) => {
	if (t) n.adoptedStyleSheets = r.map((e) => e instanceof CSSStyleSheet ? e : e.styleSheet);
	else for (let t of r) {
		let r = document.createElement("style"), i = e.litNonce;
		i !== void 0 && r.setAttribute("nonce", i), r.textContent = t.cssText, n.appendChild(r);
	}
}, l = (e) => {
	let t = "";
	for (let n of e.cssRules) t += n.cssText;
	return o(t);
}, u = t ? (e) => e : (e) => e instanceof CSSStyleSheet ? l(e) : e, { is: d, defineProperty: f, getOwnPropertyDescriptor: p, getOwnPropertyNames: m, getOwnPropertySymbols: h, getPrototypeOf: g } = Object, _ = globalThis, v, ee = _.trustedTypes, te = ee ? ee.emptyScript : "", ne = _.reactiveElementPolyfillSupportDevMode;
_.litIssuedWarnings ??= /* @__PURE__ */ new Set(), v = (e, t) => {
	t += ` See https://lit.dev/msg/${e} for more information.`, !_.litIssuedWarnings.has(t) && !_.litIssuedWarnings.has(e) && (console.warn(t), _.litIssuedWarnings.add(t));
}, queueMicrotask(() => {
	v("dev-mode", "Lit is in dev mode. Not recommended for production!"), _.ShadyDOM?.inUse && ne === void 0 && v("polyfill-support-missing", "Shadow DOM is being polyfilled via `ShadyDOM` but the `polyfill-support` module has not been loaded.");
});
var re = (e) => {
	_.emitLitDebugLogEvents && _.dispatchEvent(new CustomEvent("lit-debug", { detail: e }));
}, y = (e, t) => e, ie = {
	toAttribute(e, t) {
		switch (t) {
			case Boolean:
				e = e ? te : null;
				break;
			case Object:
			case Array: e = e == null ? e : JSON.stringify(e);
		}
		return e;
	},
	fromAttribute(e, t) {
		let n = e;
		switch (t) {
			case Boolean:
				n = e !== null;
				break;
			case Number:
				n = e === null ? null : Number(e);
				break;
			case Object:
			case Array: try {
				n = JSON.parse(e);
			} catch {
				n = null;
			}
		}
		return n;
	}
}, ae = (e, t) => !d(e, t), oe = {
	attribute: !0,
	type: String,
	converter: ie,
	reflect: !1,
	useDefault: !1,
	hasChanged: ae
};
Symbol.metadata ??= Symbol("metadata"), _.litPropertyMetadata ??= /* @__PURE__ */ new WeakMap();
var b = class extends HTMLElement {
	static addInitializer(e) {
		this.__prepare(), (this._initializers ??= []).push(e);
	}
	static get observedAttributes() {
		return this.finalize(), this.__attributeToPropertyMap && [...this.__attributeToPropertyMap.keys()];
	}
	static createProperty(e, t = oe) {
		if (t.state && (t.attribute = !1), this.__prepare(), this.prototype.hasOwnProperty(e) && (t = Object.create(t), t.wrapped = !0), this.elementProperties.set(e, t), !t.noAccessor) {
			let n = Symbol.for(`${String(e)} (@property() cache)`), r = this.getPropertyDescriptor(e, n, t);
			r !== void 0 && f(this.prototype, e, r);
		}
	}
	static getPropertyDescriptor(e, t, n) {
		let { get: r, set: i } = p(this.prototype, e) ?? {
			get() {
				return this[t];
			},
			set(e) {
				this[t] = e;
			}
		};
		if (r == null) {
			if ("value" in (p(this.prototype, e) ?? {})) throw Error(`Field ${JSON.stringify(String(e))} on ${this.name} was declared as a reactive property but it's actually declared as a value on the prototype. Usually this is due to using @property or @state on a method.`);
			v("reactive-property-without-getter", `Field ${JSON.stringify(String(e))} on ${this.name} was declared as a reactive property but it does not have a getter. This will be an error in a future version of Lit.`);
		}
		return {
			get: r,
			set(t) {
				let a = r?.call(this);
				i?.call(this, t), this.requestUpdate(e, a, n);
			},
			configurable: !0,
			enumerable: !0
		};
	}
	static getPropertyOptions(e) {
		return this.elementProperties.get(e) ?? oe;
	}
	static __prepare() {
		if (this.hasOwnProperty(y("elementProperties", this))) return;
		let e = g(this);
		e.finalize(), e._initializers !== void 0 && (this._initializers = [...e._initializers]), this.elementProperties = new Map(e.elementProperties);
	}
	static finalize() {
		if (this.hasOwnProperty(y("finalized", this))) return;
		if (this.finalized = !0, this.__prepare(), this.hasOwnProperty(y("properties", this))) {
			let e = this.properties, t = [...m(e), ...h(e)];
			for (let n of t) this.createProperty(n, e[n]);
		}
		let e = this[Symbol.metadata];
		if (e !== null) {
			let t = litPropertyMetadata.get(e);
			if (t !== void 0) for (let [e, n] of t) this.elementProperties.set(e, n);
		}
		this.__attributeToPropertyMap = /* @__PURE__ */ new Map();
		for (let [e, t] of this.elementProperties) {
			let n = this.__attributeNameForProperty(e, t);
			n !== void 0 && this.__attributeToPropertyMap.set(n, e);
		}
		this.elementStyles = this.finalizeStyles(this.styles), this.hasOwnProperty("createProperty") && v("no-override-create-property", "Overriding ReactiveElement.createProperty() is deprecated. The override will not be called with standard decorators"), this.hasOwnProperty("getPropertyDescriptor") && v("no-override-get-property-descriptor", "Overriding ReactiveElement.getPropertyDescriptor() is deprecated. The override will not be called with standard decorators");
	}
	static finalizeStyles(e) {
		let t = [];
		if (Array.isArray(e)) {
			let n = new Set(e.flat(Infinity).reverse());
			for (let e of n) t.unshift(u(e));
		} else e !== void 0 && t.push(u(e));
		return t;
	}
	static __attributeNameForProperty(e, t) {
		let n = t.attribute;
		return n === !1 ? void 0 : typeof n == "string" ? n : typeof e == "string" ? e.toLowerCase() : void 0;
	}
	constructor() {
		super(), this.__instanceProperties = void 0, this.isUpdatePending = !1, this.hasUpdated = !1, this.__reflectingProperty = null, this.__initialize();
	}
	__initialize() {
		this.__updatePromise = new Promise((e) => this.enableUpdating = e), this._$changedProperties = /* @__PURE__ */ new Map(), this.__saveInstanceProperties(), this.requestUpdate(), this.constructor._initializers?.forEach((e) => e(this));
	}
	addController(e) {
		(this.__controllers ??= /* @__PURE__ */ new Set()).add(e), this.renderRoot !== void 0 && this.isConnected && e.hostConnected?.();
	}
	removeController(e) {
		this.__controllers?.delete(e);
	}
	__saveInstanceProperties() {
		let e = /* @__PURE__ */ new Map(), t = this.constructor.elementProperties;
		for (let n of t.keys()) this.hasOwnProperty(n) && (e.set(n, this[n]), delete this[n]);
		e.size > 0 && (this.__instanceProperties = e);
	}
	createRenderRoot() {
		let e = this.shadowRoot ?? this.attachShadow(this.constructor.shadowRootOptions);
		return c(e, this.constructor.elementStyles), e;
	}
	connectedCallback() {
		this.renderRoot ??= this.createRenderRoot(), this.enableUpdating(!0), this.__controllers?.forEach((e) => e.hostConnected?.());
	}
	enableUpdating(e) {}
	disconnectedCallback() {
		this.__controllers?.forEach((e) => e.hostDisconnected?.());
	}
	attributeChangedCallback(e, t, n) {
		this._$attributeToProperty(e, n);
	}
	__propertyToAttribute(e, t) {
		let n = this.constructor.elementProperties.get(e), r = this.constructor.__attributeNameForProperty(e, n);
		if (r !== void 0 && n.reflect === !0) {
			let i = (n.converter?.toAttribute === void 0 ? ie : n.converter).toAttribute(t, n.type);
			this.constructor.enabledWarnings.includes("migration") && i === void 0 && v("undefined-attribute-value", `The attribute value for the ${e} property is undefined on element ${this.localName}. The attribute will be removed, but in the previous version of \`ReactiveElement\`, the attribute would not have changed.`), this.__reflectingProperty = e, i == null ? this.removeAttribute(r) : this.setAttribute(r, i), this.__reflectingProperty = null;
		}
	}
	_$attributeToProperty(e, t) {
		let n = this.constructor, r = n.__attributeToPropertyMap.get(e);
		if (r !== void 0 && this.__reflectingProperty !== r) {
			let e = n.getPropertyOptions(r), i = typeof e.converter == "function" ? { fromAttribute: e.converter } : e.converter?.fromAttribute === void 0 ? ie : e.converter;
			this.__reflectingProperty = r;
			let a = i.fromAttribute(t, e.type);
			this[r] = a ?? this.__defaultValues?.get(r) ?? a, this.__reflectingProperty = null;
		}
	}
	requestUpdate(e, t, n, r = !1, i) {
		if (e !== void 0) {
			e instanceof Event && v("", "The requestUpdate() method was called with an Event as the property name. This is probably a mistake caused by binding this.requestUpdate as an event listener. Instead bind a function that will call it with no arguments: () => this.requestUpdate()");
			let a = this.constructor;
			if (r === !1 && (i = this[e]), n ??= a.getPropertyOptions(e), (n.hasChanged ?? ae)(i, t) || n.useDefault && n.reflect && i === this.__defaultValues?.get(e) && !this.hasAttribute(a.__attributeNameForProperty(e, n))) this._$changeProperty(e, t, n);
			else return;
		}
		this.isUpdatePending === !1 && (this.__updatePromise = this.__enqueueUpdate());
	}
	_$changeProperty(e, t, { useDefault: n, reflect: r, wrapped: i }, a) {
		n && !(this.__defaultValues ??= /* @__PURE__ */ new Map()).has(e) && (this.__defaultValues.set(e, a ?? t ?? this[e]), i !== !0 || a !== void 0) || (this._$changedProperties.has(e) || (!this.hasUpdated && !n && (t = void 0), this._$changedProperties.set(e, t)), r === !0 && this.__reflectingProperty !== e && (this.__reflectingProperties ??= /* @__PURE__ */ new Set()).add(e));
	}
	async __enqueueUpdate() {
		this.isUpdatePending = !0;
		try {
			await this.__updatePromise;
		} catch (e) {
			Promise.reject(e);
		}
		let e = this.scheduleUpdate();
		return e != null && await e, !this.isUpdatePending;
	}
	scheduleUpdate() {
		let e = this.performUpdate();
		return this.constructor.enabledWarnings.includes("async-perform-update") && typeof e?.then == "function" && v("async-perform-update", `Element ${this.localName} returned a Promise from performUpdate(). This behavior is deprecated and will be removed in a future version of ReactiveElement.`), e;
	}
	performUpdate() {
		if (!this.isUpdatePending) return;
		if (re?.({ kind: "update" }), !this.hasUpdated) {
			this.renderRoot ??= this.createRenderRoot();
			{
				let e = [...this.constructor.elementProperties.keys()].filter((e) => this.hasOwnProperty(e) && e in g(this));
				if (e.length) throw Error(`The following properties on element ${this.localName} will not trigger updates as expected because they are set using class fields: ${e.join(", ")}. Native class fields and some compiled output will overwrite accessors used for detecting changes. See https://lit.dev/msg/class-field-shadowing for more information.`);
			}
			if (this.__instanceProperties) {
				for (let [e, t] of this.__instanceProperties) this[e] = t;
				this.__instanceProperties = void 0;
			}
			let e = this.constructor.elementProperties;
			if (e.size > 0) for (let [t, n] of e) {
				let { wrapped: e } = n, r = this[t];
				e === !0 && !this._$changedProperties.has(t) && r !== void 0 && this._$changeProperty(t, void 0, n, r);
			}
		}
		let e = !1, t = this._$changedProperties;
		try {
			e = this.shouldUpdate(t), e ? (this.willUpdate(t), this.__controllers?.forEach((e) => e.hostUpdate?.()), this.update(t)) : this.__markUpdated();
		} catch (t) {
			throw e = !1, this.__markUpdated(), t;
		}
		e && this._$didUpdate(t);
	}
	willUpdate(e) {}
	_$didUpdate(e) {
		this.__controllers?.forEach((e) => e.hostUpdated?.()), this.hasUpdated || (this.hasUpdated = !0, this.firstUpdated(e)), this.updated(e), this.isUpdatePending && this.constructor.enabledWarnings.includes("change-in-update") && v("change-in-update", `Element ${this.localName} scheduled an update (generally because a property was set) after an update completed, causing a new update to be scheduled. This is inefficient and should be avoided unless the next update can only be scheduled as a side effect of the previous update.`);
	}
	__markUpdated() {
		this._$changedProperties = /* @__PURE__ */ new Map(), this.isUpdatePending = !1;
	}
	get updateComplete() {
		return this.getUpdateComplete();
	}
	getUpdateComplete() {
		return this.__updatePromise;
	}
	shouldUpdate(e) {
		return !0;
	}
	update(e) {
		this.__reflectingProperties &&= this.__reflectingProperties.forEach((e) => this.__propertyToAttribute(e, this[e])), this.__markUpdated();
	}
	updated(e) {}
	firstUpdated(e) {}
};
b.elementStyles = [], b.shadowRootOptions = { mode: "open" }, b[y("elementProperties", b)] = /* @__PURE__ */ new Map(), b[y("finalized", b)] = /* @__PURE__ */ new Map(), ne?.({ ReactiveElement: b });
{
	b.enabledWarnings = ["change-in-update", "async-perform-update"];
	let e = function(e) {
		e.hasOwnProperty(y("enabledWarnings", e)) || (e.enabledWarnings = e.enabledWarnings.slice());
	};
	b.enableWarning = function(t) {
		e(this), this.enabledWarnings.includes(t) || this.enabledWarnings.push(t);
	}, b.disableWarning = function(t) {
		e(this);
		let n = this.enabledWarnings.indexOf(t);
		n >= 0 && this.enabledWarnings.splice(n, 1);
	};
}
(_.reactiveElementVersions ??= []).push("2.1.2"), _.reactiveElementVersions.length > 1 && queueMicrotask(() => {
	v("multiple-versions", "Multiple versions of Lit loaded. Loading multiple versions is not recommended.");
});
//#endregion
//#region node_modules/lit-html/development/lit-html.js
var x = globalThis, S = (e) => {
	x.emitLitDebugLogEvents && x.dispatchEvent(new CustomEvent("lit-debug", { detail: e }));
}, se = 0, C;
x.litIssuedWarnings ??= /* @__PURE__ */ new Set(), C = (e, t) => {
	t += e ? ` See https://lit.dev/msg/${e} for more information.` : "", !x.litIssuedWarnings.has(t) && !x.litIssuedWarnings.has(e) && (console.warn(t), x.litIssuedWarnings.add(t));
}, queueMicrotask(() => {
	C("dev-mode", "Lit is in dev mode. Not recommended for production!");
});
var w = x.ShadyDOM?.inUse && x.ShadyDOM?.noPatch === !0 ? x.ShadyDOM.wrap : (e) => e, ce = x.trustedTypes, le = ce ? ce.createPolicy("lit-html", { createHTML: (e) => e }) : void 0, ue = (e) => e, de = (e, t, n) => ue, fe = (e) => {
	if (F !== de) throw Error("Attempted to overwrite existing lit-html security policy. setSanitizeDOMValueFactory should be called at most once.");
	F = e;
}, pe = () => {
	F = de;
}, me = (e, t, n) => F(e, t, n), he = "$lit$", T = `lit$${Math.random().toFixed(9).slice(2)}$`, ge = "?" + T, _e = `<${ge}>`, E = document, D = () => E.createComment(""), O = (e) => e === null || typeof e != "object" && typeof e != "function", ve = Array.isArray, ye = (e) => ve(e) || typeof e?.[Symbol.iterator] == "function", be = "[ 	\n\f\r]", xe = "[^ 	\n\f\r\"'`<>=]", Se = "[^\\s\"'>=/]", k = /<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g, Ce = 1, we = 2, Te = 3, Ee = /-->/g, De = />/g, A = RegExp(`>|${be}(?:(${Se}+)(${be}*=${be}*(?:${xe}|("|')|))|$)`, "g"), Oe = 0, ke = 1, Ae = 2, je = 3, Me = /'/g, Ne = /"/g, Pe = /^(?:script|style|textarea|title)$/i, Fe = 1, Ie = 2, Le = 3, Re = 1, ze = 2, Be = 3, Ve = 4, He = 5, Ue = 6, We = 7, j = ((e) => (t, ...n) => (t.some((e) => e === void 0) && console.warn("Some template strings are undefined.\nThis is probably caused by illegal octal escape sequences."), n.some((e) => e?._$litStatic$) && C("", "Static values 'literal' or 'unsafeStatic' cannot be used as values to non-static templates.\nPlease use the static 'html' tag function. See https://lit.dev/docs/templates/expressions/#static-expressions"), {
	_$litType$: e,
	strings: t,
	values: n
}))(Fe), M = Symbol.for("lit-noChange"), N = Symbol.for("lit-nothing"), Ge = /* @__PURE__ */ new WeakMap(), P = E.createTreeWalker(E, 129), F = de;
function Ke(e, t) {
	if (!ve(e) || !e.hasOwnProperty("raw")) {
		let e = "invalid template strings array";
		throw e = "Internal Error: expected template strings to be an array\n          with a 'raw' field. Faking a template strings array by\n          calling html or svg like an ordinary function is effectively\n          the same as calling unsafeHtml and can lead to major security\n          issues, e.g. opening your code up to XSS attacks.\n          If you're using the html or svg tagged template functions normally\n          and still seeing this error, please file a bug at\n          https://github.com/lit/lit/issues/new?template=bug_report.md\n          and include information about your build tooling, if any.".replace(/\n */g, "\n"), Error(e);
	}
	return le === void 0 ? t : le.createHTML(t);
}
var qe = (e, t) => {
	let n = e.length - 1, r = [], i = t === Ie ? "<svg>" : t === Le ? "<math>" : "", a, o = k;
	for (let t = 0; t < n; t++) {
		let n = e[t], s = -1, c, l = 0, u;
		for (; l < n.length && (o.lastIndex = l, u = o.exec(n), u !== null);) if (l = o.lastIndex, o === k) {
			if (u[Ce] === "!--") o = Ee;
			else if (u[Ce] !== void 0) o = De;
			else if (u[we] !== void 0) Pe.test(u[we]) && (a = RegExp(`</${u[we]}`, "g")), o = A;
			else if (u[Te] !== void 0) throw Error("Bindings in tag names are not supported. Please use static templates instead. See https://lit.dev/docs/templates/expressions/#static-expressions");
		} else o === A ? u[Oe] === ">" ? (o = a ?? k, s = -1) : u[ke] === void 0 ? s = -2 : (s = o.lastIndex - u[Ae].length, c = u[ke], o = u[je] === void 0 ? A : u[je] === "\"" ? Ne : Me) : o === Ne || o === Me ? o = A : o === Ee || o === De ? o = k : (o = A, a = void 0);
		console.assert(s === -1 || o === A || o === Me || o === Ne, "unexpected parse state B");
		let d = o === A && e[t + 1].startsWith("/>") ? " " : "";
		i += o === k ? n + _e : s >= 0 ? (r.push(c), n.slice(0, s) + he + n.slice(s) + T + d) : n + T + (s === -2 ? t : d);
	}
	return [Ke(e, i + (e[n] || "<?>") + (t === Ie ? "</svg>" : t === Le ? "</math>" : "")), r];
}, Je = class e {
	constructor({ strings: t, _$litType$: n }, r) {
		this.parts = [];
		let i, a = 0, o = 0, s = t.length - 1, c = this.parts, [l, u] = qe(t, n);
		if (this.el = e.createElement(l, r), P.currentNode = this.el.content, n === Ie || n === Le) {
			let e = this.el.content.firstChild;
			e.replaceWith(...e.childNodes);
		}
		for (; (i = P.nextNode()) !== null && c.length < s;) {
			if (i.nodeType === 1) {
				{
					let e = i.localName;
					if (/^(?:textarea|template)$/i.test(e) && i.innerHTML.includes(T)) {
						let t = `Expressions are not supported inside \`${e}\` elements. See https://lit.dev/msg/expression-in-${e} for more information.`;
						if (e === "template") throw Error(t);
						C("", t);
					}
				}
				if (i.hasAttributes()) for (let e of i.getAttributeNames()) if (e.endsWith(he)) {
					let t = u[o++], n = i.getAttribute(e).split(T), r = /([.?@])?(.*)/.exec(t);
					c.push({
						type: Re,
						index: a,
						name: r[2],
						strings: n,
						ctor: r[1] === "." ? Ze : r[1] === "?" ? Qe : r[1] === "@" ? $e : L
					}), i.removeAttribute(e);
				} else e.startsWith(T) && (c.push({
					type: Ue,
					index: a
				}), i.removeAttribute(e));
				if (Pe.test(i.tagName)) {
					let e = i.textContent.split(T), t = e.length - 1;
					if (t > 0) {
						i.textContent = ce ? ce.emptyScript : "";
						for (let n = 0; n < t; n++) i.append(e[n], D()), P.nextNode(), c.push({
							type: ze,
							index: ++a
						});
						i.append(e[t], D());
					}
				}
			} else if (i.nodeType === 8) {
				if (i.data === ge) c.push({
					type: ze,
					index: a
				});
				else {
					let e = -1;
					for (; (e = i.data.indexOf(T, e + 1)) !== -1;) c.push({
						type: We,
						index: a
					}), e += T.length - 1;
				}
			}
			a++;
		}
		if (u.length !== o) throw Error("Detected duplicate attribute bindings. This occurs if your template has duplicate attributes on an element tag. For example \"<input ?disabled=${true} ?disabled=${false}>\" contains a duplicate \"disabled\" attribute. The error was detected in the following template: \n`" + t.join("${...}") + "`");
		S && S({
			kind: "template prep",
			template: this,
			clonableTemplate: this.el,
			parts: this.parts,
			strings: t
		});
	}
	static createElement(e, t) {
		let n = E.createElement("template");
		return n.innerHTML = e, n;
	}
};
function I(e, t, n = e, r) {
	if (t === M) return t;
	let i = r === void 0 ? n.__directive : n.__directives?.[r], a = O(t) ? void 0 : t._$litDirective$;
	return i?.constructor !== a && (i?._$notifyDirectiveConnectionChanged?.(!1), a === void 0 ? i = void 0 : (i = new a(e), i._$initialize(e, n, r)), r === void 0 ? n.__directive = i : (n.__directives ??= [])[r] = i), i !== void 0 && (t = I(e, i._$resolve(e, t.values), i, r)), t;
}
var Ye = class {
	constructor(e, t) {
		this._$parts = [], this._$disconnectableChildren = void 0, this._$template = e, this._$parent = t;
	}
	get parentNode() {
		return this._$parent.parentNode;
	}
	get _$isConnected() {
		return this._$parent._$isConnected;
	}
	_clone(e) {
		let { el: { content: t }, parts: n } = this._$template, r = (e?.creationScope ?? E).importNode(t, !0);
		P.currentNode = r;
		let i = P.nextNode(), a = 0, o = 0, s = n[0];
		for (; s !== void 0;) {
			if (a === s.index) {
				let t;
				s.type === ze ? t = new Xe(i, i.nextSibling, this, e) : s.type === Re ? t = new s.ctor(i, s.name, s.strings, this, e) : s.type === Ue && (t = new et(i, this, e)), this._$parts.push(t), s = n[++o];
			}
			a !== s?.index && (i = P.nextNode(), a++);
		}
		return P.currentNode = E, r;
	}
	_update(e) {
		let t = 0;
		for (let n of this._$parts) n !== void 0 && (S && S({
			kind: "set part",
			part: n,
			value: e[t],
			valueIndex: t,
			values: e,
			templateInstance: this
		}), n.strings === void 0 ? n._$setValue(e[t]) : (n._$setValue(e, n, t), t += n.strings.length - 2)), t++;
	}
}, Xe = class e {
	get _$isConnected() {
		return this._$parent?._$isConnected ?? this.__isConnected;
	}
	constructor(e, t, n, r) {
		this.type = ze, this._$committedValue = N, this._$disconnectableChildren = void 0, this._$startNode = e, this._$endNode = t, this._$parent = n, this.options = r, this.__isConnected = r?.isConnected ?? !0, this._textSanitizer = void 0;
	}
	get parentNode() {
		let e = w(this._$startNode).parentNode, t = this._$parent;
		return t !== void 0 && e?.nodeType === 11 && (e = t.parentNode), e;
	}
	get startNode() {
		return this._$startNode;
	}
	get endNode() {
		return this._$endNode;
	}
	_$setValue(e, t = this) {
		if (this.parentNode === null) throw Error("This `ChildPart` has no `parentNode` and therefore cannot accept a value. This likely means the element containing the part was manipulated in an unsupported way outside of Lit's control such that the part's marker nodes were ejected from DOM. For example, setting the element's `innerHTML` or `textContent` can do this.");
		if (e = I(this, e, t), O(e)) e === N || e == null || e === "" ? (this._$committedValue !== N && (S && S({
			kind: "commit nothing to child",
			start: this._$startNode,
			end: this._$endNode,
			parent: this._$parent,
			options: this.options
		}), this._$clear()), this._$committedValue = N) : e !== this._$committedValue && e !== M && this._commitText(e);
		else if (e._$litType$ !== void 0) this._commitTemplateResult(e);
		else if (e.nodeType !== void 0) {
			if (this.options?.host === e) {
				this._commitText("[probable mistake: rendered a template's host in itself (commonly caused by writing ${this} in a template]"), console.warn("Attempted to render the template host", e, "inside itself. This is almost always a mistake, and in dev mode ", "we render some warning text. In production however, we'll ", "render it, which will usually result in an error, and sometimes ", "in the element disappearing from the DOM.");
				return;
			}
			this._commitNode(e);
		} else ye(e) ? this._commitIterable(e) : this._commitText(e);
	}
	_insert(e) {
		return w(w(this._$startNode).parentNode).insertBefore(e, this._$endNode);
	}
	_commitNode(e) {
		if (this._$committedValue !== e) {
			if (this._$clear(), F !== de) {
				let e = this._$startNode.parentNode?.nodeName;
				if (e === "STYLE" || e === "SCRIPT") {
					let t = "Forbidden";
					throw t = e === "STYLE" ? "Lit does not support binding inside style nodes. This is a security risk, as style injection attacks can exfiltrate data and spoof UIs. Consider instead using css`...` literals to compose styles, and do dynamic styling with css custom properties, ::parts, <slot>s, and by mutating the DOM rather than stylesheets." : "Lit does not support binding inside script nodes. This is a security risk, as it could allow arbitrary code execution.", Error(t);
				}
			}
			S && S({
				kind: "commit node",
				start: this._$startNode,
				parent: this._$parent,
				value: e,
				options: this.options
			}), this._$committedValue = this._insert(e);
		}
	}
	_commitText(e) {
		if (this._$committedValue !== N && O(this._$committedValue)) {
			let t = w(this._$startNode).nextSibling;
			this._textSanitizer === void 0 && (this._textSanitizer = me(t, "data", "property")), e = this._textSanitizer(e), S && S({
				kind: "commit text",
				node: t,
				value: e,
				options: this.options
			}), t.data = e;
		} else {
			let t = E.createTextNode("");
			this._commitNode(t), this._textSanitizer === void 0 && (this._textSanitizer = me(t, "data", "property")), e = this._textSanitizer(e), S && S({
				kind: "commit text",
				node: t,
				value: e,
				options: this.options
			}), t.data = e;
		}
		this._$committedValue = e;
	}
	_commitTemplateResult(e) {
		let { values: t, _$litType$: n } = e, r = typeof n == "number" ? this._$getTemplate(e) : (n.el === void 0 && (n.el = Je.createElement(Ke(n.h, n.h[0]), this.options)), n);
		if (this._$committedValue?._$template === r) S && S({
			kind: "template updating",
			template: r,
			instance: this._$committedValue,
			parts: this._$committedValue._$parts,
			options: this.options,
			values: t
		}), this._$committedValue._update(t);
		else {
			let e = new Ye(r, this), n = e._clone(this.options);
			S && S({
				kind: "template instantiated",
				template: r,
				instance: e,
				parts: e._$parts,
				options: this.options,
				fragment: n,
				values: t
			}), e._update(t), S && S({
				kind: "template instantiated and updated",
				template: r,
				instance: e,
				parts: e._$parts,
				options: this.options,
				fragment: n,
				values: t
			}), this._commitNode(n), this._$committedValue = e;
		}
	}
	_$getTemplate(e) {
		let t = Ge.get(e.strings);
		return t === void 0 && Ge.set(e.strings, t = new Je(e)), t;
	}
	_commitIterable(t) {
		ve(this._$committedValue) || (this._$committedValue = [], this._$clear());
		let n = this._$committedValue, r = 0, i;
		for (let a of t) r === n.length ? n.push(i = new e(this._insert(D()), this._insert(D()), this, this.options)) : i = n[r], i._$setValue(a), r++;
		r < n.length && (this._$clear(i && w(i._$endNode).nextSibling, r), n.length = r);
	}
	_$clear(e = w(this._$startNode).nextSibling, t) {
		for (this._$notifyConnectionChanged?.(!1, !0, t); e !== this._$endNode;) {
			let t = w(e).nextSibling;
			w(e).remove(), e = t;
		}
	}
	setConnected(e) {
		if (this._$parent === void 0) this.__isConnected = e, this._$notifyConnectionChanged?.(e);
		else throw Error("part.setConnected() may only be called on a RootPart returned from render().");
	}
}, L = class {
	get tagName() {
		return this.element.tagName;
	}
	get _$isConnected() {
		return this._$parent._$isConnected;
	}
	constructor(e, t, n, r, i) {
		this.type = Re, this._$committedValue = N, this._$disconnectableChildren = void 0, this.element = e, this.name = t, this._$parent = r, this.options = i, n.length > 2 || n[0] !== "" || n[1] !== "" ? (this._$committedValue = Array(n.length - 1).fill(/* @__PURE__ */ new String()), this.strings = n) : this._$committedValue = N, this._sanitizer = void 0;
	}
	_$setValue(e, t = this, n, r) {
		let i = this.strings, a = !1;
		if (i === void 0) e = I(this, e, t, 0), a = !O(e) || e !== this._$committedValue && e !== M, a && (this._$committedValue = e);
		else {
			let r = e;
			e = i[0];
			let o, s;
			for (o = 0; o < i.length - 1; o++) s = I(this, r[n + o], t, o), s === M && (s = this._$committedValue[o]), a ||= !O(s) || s !== this._$committedValue[o], s === N ? e = N : e !== N && (e += (s ?? "") + i[o + 1]), this._$committedValue[o] = s;
		}
		a && !r && this._commitValue(e);
	}
	_commitValue(e) {
		e === N ? w(this.element).removeAttribute(this.name) : (this._sanitizer === void 0 && (this._sanitizer = F(this.element, this.name, "attribute")), e = this._sanitizer(e ?? ""), S && S({
			kind: "commit attribute",
			element: this.element,
			name: this.name,
			value: e,
			options: this.options
		}), w(this.element).setAttribute(this.name, e ?? ""));
	}
}, Ze = class extends L {
	constructor() {
		super(...arguments), this.type = Be;
	}
	_commitValue(e) {
		this._sanitizer === void 0 && (this._sanitizer = F(this.element, this.name, "property")), e = this._sanitizer(e), S && S({
			kind: "commit property",
			element: this.element,
			name: this.name,
			value: e,
			options: this.options
		}), this.element[this.name] = e === N ? void 0 : e;
	}
}, Qe = class extends L {
	constructor() {
		super(...arguments), this.type = Ve;
	}
	_commitValue(e) {
		S && S({
			kind: "commit boolean attribute",
			element: this.element,
			name: this.name,
			value: !!(e && e !== N),
			options: this.options
		}), w(this.element).toggleAttribute(this.name, !!e && e !== N);
	}
}, $e = class extends L {
	constructor(e, t, n, r, i) {
		if (super(e, t, n, r, i), this.type = He, this.strings !== void 0) throw Error(`A \`<${e.localName}>\` has a \`@${t}=...\` listener with invalid content. Event listeners in templates must have exactly one expression and no surrounding text.`);
	}
	_$setValue(e, t = this) {
		if (e = I(this, e, t, 0) ?? N, e === M) return;
		let n = this._$committedValue, r = e === N && n !== N || e.capture !== n.capture || e.once !== n.once || e.passive !== n.passive, i = e !== N && (n === N || r);
		S && S({
			kind: "commit event listener",
			element: this.element,
			name: this.name,
			value: e,
			options: this.options,
			removeListener: r,
			addListener: i,
			oldListener: n
		}), r && this.element.removeEventListener(this.name, this, n), i && this.element.addEventListener(this.name, this, e), this._$committedValue = e;
	}
	handleEvent(e) {
		typeof this._$committedValue == "function" ? this._$committedValue.call(this.options?.host ?? this.element, e) : this._$committedValue.handleEvent(e);
	}
}, et = class {
	constructor(e, t, n) {
		this.element = e, this.type = Ue, this._$disconnectableChildren = void 0, this._$parent = t, this.options = n;
	}
	get _$isConnected() {
		return this._$parent._$isConnected;
	}
	_$setValue(e) {
		S && S({
			kind: "commit to element binding",
			element: this.element,
			value: e,
			options: this.options
		}), I(this, e);
	}
}, tt = {
	_boundAttributeSuffix: he,
	_marker: T,
	_markerMatch: ge,
	_HTML_RESULT: Fe,
	_getTemplateHtml: qe,
	_TemplateInstance: Ye,
	_isIterable: ye,
	_resolveDirective: I,
	_ChildPart: Xe,
	_AttributePart: L,
	_BooleanAttributePart: Qe,
	_EventPart: $e,
	_PropertyPart: Ze,
	_ElementPart: et
}, nt = x.litHtmlPolyfillSupportDevMode;
nt?.(Je, Xe), (x.litHtmlVersions ??= []).push("3.3.3"), x.litHtmlVersions.length > 1 && queueMicrotask(() => {
	C("multiple-versions", "Multiple versions of Lit loaded. Loading multiple versions is not recommended.");
});
var rt = (e, t, n) => {
	if (t == null) throw TypeError(`The container to render into may not be ${t}`);
	let r = se++, i = n?.renderBefore ?? t, a = i._$litPart$;
	if (S && S({
		kind: "begin render",
		id: r,
		value: e,
		container: t,
		options: n,
		part: a
	}), a === void 0) {
		let e = n?.renderBefore ?? null;
		i._$litPart$ = a = new Xe(t.insertBefore(D(), e), e, void 0, n ?? {});
	}
	return a._$setValue(e), S && S({
		kind: "end render",
		id: r,
		value: e,
		container: t,
		options: n,
		part: a
	}), a;
};
rt.setSanitizer = fe, rt.createSanitizer = me, rt._testOnlyClearSanitizerFactoryDoNotCallOrElse = pe;
//#endregion
//#region node_modules/lit-element/development/lit-element.js
var it = (e, t) => e, R = globalThis, at;
R.litIssuedWarnings ??= /* @__PURE__ */ new Set(), at = (e, t) => {
	t += ` See https://lit.dev/msg/${e} for more information.`, !R.litIssuedWarnings.has(t) && !R.litIssuedWarnings.has(e) && (console.warn(t), R.litIssuedWarnings.add(t));
};
var z = class extends b {
	constructor() {
		super(...arguments), this.renderOptions = { host: this }, this.__childPart = void 0;
	}
	createRenderRoot() {
		let e = super.createRenderRoot();
		return this.renderOptions.renderBefore ??= e.firstChild, e;
	}
	update(e) {
		let t = this.render();
		this.hasUpdated || (this.renderOptions.isConnected = this.isConnected), super.update(e), this.__childPart = rt(t, this.renderRoot, this.renderOptions);
	}
	connectedCallback() {
		super.connectedCallback(), this.__childPart?.setConnected(!0);
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this.__childPart?.setConnected(!1);
	}
	render() {
		return M;
	}
};
z._$litElement$ = !0, z[it("finalized", z)] = !0, R.litElementHydrateSupport?.({ LitElement: z });
var ot = R.litElementPolyfillSupportDevMode;
ot?.({ LitElement: z }), (R.litElementVersions ??= []).push("4.2.2"), R.litElementVersions.length > 1 && queueMicrotask(() => {
	at("multiple-versions", "Multiple versions of Lit loaded. Loading multiple versions is not recommended.");
});
//#endregion
//#region node_modules/@lit/reactive-element/development/decorators/property.js
var st;
globalThis.litIssuedWarnings ??= /* @__PURE__ */ new Set(), st = (e, t) => {
	t += ` See https://lit.dev/msg/${e} for more information.`, !globalThis.litIssuedWarnings.has(t) && !globalThis.litIssuedWarnings.has(e) && (console.warn(t), globalThis.litIssuedWarnings.add(t));
};
var ct = (e, t, n) => {
	let r = t.hasOwnProperty(n);
	return t.constructor.createProperty(n, e), r ? Object.getOwnPropertyDescriptor(t, n) : void 0;
}, lt = {
	attribute: !0,
	type: String,
	converter: ie,
	reflect: !1,
	hasChanged: ae
}, ut = (e = lt, t, n) => {
	let { kind: r, metadata: i } = n;
	i ?? st("missing-class-metadata", `The class ${t} is missing decorator metadata. This could mean that you're using a compiler that supports decorators but doesn't support decorator metadata, such as TypeScript 5.1. Please update your compiler.`);
	let a = globalThis.litPropertyMetadata.get(i);
	if (a === void 0 && globalThis.litPropertyMetadata.set(i, a = /* @__PURE__ */ new Map()), r === "setter" && (e = Object.create(e), e.wrapped = !0), a.set(n.name, e), r === "accessor") {
		let { name: r } = n;
		return {
			set(n) {
				let i = t.get.call(this);
				t.set.call(this, n), this.requestUpdate(r, i, e, !0, n);
			},
			init(t) {
				return t !== void 0 && this._$changeProperty(r, void 0, e, t), t;
			}
		};
	}
	if (r === "setter") {
		let { name: r } = n;
		return function(n) {
			let i = this[r];
			t.call(this, n), this.requestUpdate(r, i, e, !0, n);
		};
	}
	throw Error(`Unsupported decorator location: ${r}`);
};
function dt(e) {
	return (t, n) => typeof n == "object" ? ut(e, t, n) : ct(e, t, n);
}
//#endregion
//#region node_modules/@lit/reactive-element/development/decorators/state.js
function ft(e) {
	return dt({
		...e,
		state: !0,
		attribute: !1
	});
}
globalThis.litIssuedWarnings ??= /* @__PURE__ */ new Set();
//#endregion
//#region src/api.ts
var pt = class extends Error {
	constructor(e, t, n) {
		super(n), this.status = e, this.code = t;
	}
}, mt = class {
	constructor(e, t, n = (...e) => fetch(...e)) {
		this.tokens = t, this.fetcher = n, this.baseUrl = e.replace(/\/$/, "");
	}
	presets() {
		return this.request("/workflow-presets");
	}
	preset(e) {
		return this.request(`/workflow-presets/${encodeURIComponent(e)}`);
	}
	createPreset(e) {
		return this.request("/workflow-presets", "POST", e);
	}
	updatePreset(e, t) {
		return this.request(`/workflow-presets/${encodeURIComponent(e)}`, "PUT", t);
	}
	deletePreset(e) {
		return this.request(`/workflow-presets/${encodeURIComponent(e)}`, "DELETE");
	}
	tasks() {
		return this.request("/tasks");
	}
	packages() {
		return this.request("/packages");
	}
	package(e) {
		return this.request(`/packages/${encodeURIComponent(e)}`);
	}
	integrations() {
		return this.request("/integrations");
	}
	integration(e) {
		return this.request(`/integrations/${encodeURIComponent(e)}`);
	}
	refreshIntegration(e) {
		return this.request(`/integrations/${encodeURIComponent(e)}/refresh`, "POST");
	}
	workflows() {
		return this.request("/workflows");
	}
	workflow(e) {
		return this.request(`/workflows/${encodeURIComponent(e)}`);
	}
	taskRuns(e) {
		return this.request(`/workflows/${encodeURIComponent(e)}/task-runs`);
	}
	taskRun(e) {
		return this.request(`/task-runs/${encodeURIComponent(e)}`);
	}
	createWorkflow(e) {
		return this.request("/workflows", "POST", e);
	}
	cancelPreview(e) {
		return this.request(`/workflows/${encodeURIComponent(e)}/cancel-preview`);
	}
	cancelWithFiles(e, t) {
		return this.request(`/workflows/${encodeURIComponent(e)}/cancel-with-files`, "POST", { preview_token: t });
	}
	command(e, t) {
		return this.request(`/workflows/${encodeURIComponent(e)}/${t}`, "POST");
	}
	resume(e, t) {
		return this.request(`/workflows/${encodeURIComponent(e)}/resume`, "POST", t);
	}
	ticket() {
		return this.request("/websocket-tickets", "POST");
	}
	async request(e, t = "GET", n) {
		let r = `${this.baseUrl}/api/v1${e}`, i = await this.tokens.getToken(), a = this.tokens.currentRevision;
		if (!i) throw new pt(401, "api.unauthorized", "Access token required");
		let o = (e) => this.fetcher(r, {
			method: t,
			headers: {
				Authorization: `Bearer ${e}`,
				...n === void 0 ? {} : { "Content-Type": "application/json" }
			},
			...n === void 0 ? {} : { body: JSON.stringify(n) }
		}), s = await o(i);
		if (s.status === 401 && (this.tokens.invalidate(a), this.tokens.canRefreshCallback && (i = await this.tokens.getToken(!0), i && (s = await o(i)))), !s.ok) {
			let e = "api.request_failed", t = "Request failed";
			try {
				let n = await s.json();
				n.error?.code && (e = n.error.code), n.error?.message && (t = n.error.message);
			} catch {}
			throw new pt(s.status, e, t);
		}
		if (s.status !== 204) return s.json();
	}
}, ht = "taskflow-access-token", gt = () => {
	try {
		return typeof window > "u" ? null : window.localStorage;
	} catch {
		return null;
	}
};
function _t(e = gt()) {
	if (!e) return null;
	try {
		return e.getItem("taskflow-access-token")?.trim() || null;
	} catch {
		return null;
	}
}
function vt(e, t = gt()) {
	if (!t) return;
	let n = e.trim();
	try {
		n ? t.setItem(ht, n) : t.removeItem(ht);
	} catch {}
}
function yt(e = gt()) {
	if (e) try {
		e.removeItem(ht);
	} catch {}
}
//#endregion
//#region src/auth.ts
var bt = class {
	constructor(e) {
		this.configuredToken = null, this.callback = void 0, this.callbackToken = null, this.manualToken = _t(), this.staticTokenRejected = !1, this.revision = 0, this.metaToken = e?.trim() || null;
	}
	configure(e) {
		if (e.accessToken !== void 0 && e.getAccessToken !== void 0) throw Error("Configure one token source");
		this.configuredToken = e.accessToken?.trim() || null, this.callback = e.getAccessToken, this.callbackToken = null, this.staticTokenRejected = !1, this.revision += 1;
	}
	get currentRevision() {
		return this.revision;
	}
	async getToken(e = !1) {
		if (this.manualToken && this.staticTokenRejected && !this.callback) return this.manualToken;
		if (this.callback) {
			if (e || this.callbackToken === null) {
				let e = this.callback, t = this.revision, n = (await e())?.trim() || null;
				if (t !== this.revision) return this.getToken();
				this.callbackToken = n;
			}
			return this.callbackToken || this.manualToken;
		}
		return this.staticTokenRejected ? this.manualToken : this.configuredToken || this.metaToken || this.manualToken;
	}
	setManualToken(e) {
		this.manualToken = e.trim() || null, vt(e);
	}
	clearManualToken() {
		this.manualToken = null, yt();
	}
	get hasManualToken() {
		return this.manualToken !== null;
	}
	invalidate(e) {
		(e === void 0 || e === this.revision) && (this.staticTokenRejected = !0, this.callbackToken = null);
	}
	get canRefreshCallback() {
		return this.callback !== void 0;
	}
};
function xt(e) {
	return document.querySelector(`meta[name="${e}"]`)?.content?.trim() || null;
}
//#endregion
//#region src/live.ts
var St = class {
	constructor(e, t, n, r = (e, t) => new WebSocket(e, t)) {
		this.api = e, this.store = t, this.baseUrl = n, this.socketFactory = r, this.connectionState = "disconnected", this.onStateChange = null, this.socket = null, this.retryTimer = null, this.stopped = !1;
	}
	async connect() {
		if (this.stopped = !1, !this.socket) {
			this.setState("connecting");
			try {
				let e = await this.api.ticket();
				if (this.stopped) return;
				let t = new URL("/api/v1/events", this.baseUrl);
				t.protocol = t.protocol === "https:" ? "wss:" : "ws:";
				let n = this.socketFactory(t.toString(), [e.ticket]);
				this.socket = n, n.addEventListener("open", (() => {
					this.socket !== n || this.stopped || (this.setState("connected"), this.store.resync().catch(() => {}));
				})), n.addEventListener("message", ((e) => {
					if (!(this.socket !== n || this.stopped)) try {
						let t = JSON.parse(e.data);
						t && typeof t.type == "string" && t.data && typeof t.data == "object" && !Array.isArray(t.data) && this.store.applyEvent(t);
					} catch {}
				})), n.addEventListener("close", (() => this.disconnected(n))), n.addEventListener("error", (() => this.disconnected(n)));
			} catch {
				this.stopped || this.scheduleReconnect();
			}
		}
	}
	close() {
		this.stopped = !0, this.retryTimer !== null && clearTimeout(this.retryTimer), this.retryTimer = null;
		let e = this.socket;
		this.socket = null, e?.close(), this.setState("disconnected");
	}
	disconnected(e) {
		this.socket === e && (this.socket = null, e.close(), this.stopped || this.scheduleReconnect());
	}
	scheduleReconnect() {
		this.retryTimer !== null || this.stopped || (this.setState("reconnecting"), this.retryTimer = setTimeout(() => {
			this.retryTimer = null, this.connect();
		}, 1e3));
	}
	setState(e) {
		this.connectionState = e, this.onStateChange?.();
	}
};
//#endregion
//#region src/mobile-table-labels.ts
function Ct(e) {
	for (let t of e.querySelectorAll("table")) {
		let e = [...t.querySelectorAll("thead th")].map((e) => e.textContent?.trim() || "");
		for (let n of t.querySelectorAll("tbody tr")) [...n.querySelectorAll("td")].forEach((t, n) => {
			t.dataset.mobileLabel = e[n] || "";
		});
	}
}
//#endregion
//#region src/store.ts
var wt = /* @__PURE__ */ new Set([
	"ready",
	"waiting",
	"preparing",
	"needs_attention"
]), Tt = class {
	constructor(e) {
		this.api = e, this.tasks = [], this.presets = [], this.presetsLoading = !1, this.presetError = null, this.presetInflight = null, this.presetReloadQueued = !1, this.packages = [], this.integrations = [], this.integrationDetail = null, this.workflows = [], this.taskRuns = [], this.loading = !1, this.error = null, this.onChange = null, this.inflight = null, this.buffered = [];
	}
	get readyPackages() {
		let e = new Set(this.integrations.map((e) => e.id));
		return this.packages.filter((t) => t.status === "ready" && !t.workflow_id && e.has(t.integration_id));
	}
	get selectablePackages() {
		let e = new Set(this.integrations.map((e) => e.id));
		return this.packages.filter((t) => wt.has(t.status) && !t.workflow_id && e.has(t.integration_id));
	}
	loadPresets() {
		return this.presetInflight ? this.presetInflight : (this.presetsLoading = !0, this.emit(), this.presetInflight = (async () => {
			try {
				do {
					this.presetReloadQueued = !1;
					try {
						let e = await this.api.presets();
						if (this.presetReloadQueued) continue;
						if (!Array.isArray(e) || !e.every((e) => e && typeof e.code == "string" && typeof e.name == "string" && Array.isArray(e.tasks) && e.tasks.every((e) => typeof e == "string") && e.defaults !== null && typeof e.defaults == "object" && !Array.isArray(e.defaults))) throw Error("Preset catalog must contain valid preset documents");
						this.presets = e, this.presetError = null;
					} catch (e) {
						this.presetReloadQueued || (this.presetError = e instanceof Error ? e.message : "Unable to load presets");
					}
				} while (this.presetReloadQueued);
			} finally {
				this.presetsLoading = !1, this.presetInflight = null, this.emit();
			}
		})(), this.presetInflight);
	}
	reloadPresets() {
		return this.presetReloadQueued = !0, this.loadPresets();
	}
	async loadIntegrationDetail(e) {
		this.integrationDetail = await this.api.integration(e), this.emit();
	}
	resync() {
		if (this.inflight) return this.inflight;
		this.loading = !0, this.emit();
		let e = async () => {
			try {
				let [e, t, n, r] = await Promise.all([
					this.api.tasks(),
					this.api.packages(),
					this.api.integrations(),
					this.api.workflows()
				]), i = await Promise.all(r.map((e) => this.api.taskRuns(e.id)));
				this.tasks = e, this.packages = t, this.integrations = n, this.workflows = r, this.taskRuns = i.flat(), this.error = null;
			} catch (e) {
				throw this.error = e instanceof Error ? e.message : "Unable to load state", e;
			} finally {
				this.loading = !1;
				let e = this.buffered;
				this.buffered = [];
				for (let t of e) this.applyEventNow(t);
				this.emit();
			}
		};
		return this.inflight = e().finally(() => {
			this.inflight = null;
		}), this.inflight;
	}
	applyEvent(e) {
		if (this.loading) {
			this.buffered.push(e);
			return;
		}
		this.applyEventNow(e), this.emit();
	}
	applyEventNow(e) {
		let t = e.data;
		e.type !== "notification" && typeof t.id == "string" && (e.type === "workflow.updated" ? this.workflows = Et(this.workflows, t) : e.type === "task_run.updated" ? this.taskRuns = Et(this.taskRuns, t) : e.type === "package.updated" ? this.packages = Et(this.packages, t) : e.type === "integration.updated" && (this.integrations = Et(this.integrations, t)));
	}
	emit() {
		this.onChange?.();
	}
};
function Et(e, t) {
	let n = e.findIndex((e) => e.id === t.id);
	if (n === -1) return [...e, t];
	let r = [...e];
	return r[n] = t, r;
}
//#endregion
//#region src/styles.ts
var Dt = s`
  :host {
    display: block;
    box-sizing: border-box;
    color: var(--tf-text);
    background: var(--tf-bg);
    font: 15px/1.5 var(--tf-font-family);
    min-height: 100vh;
  }
  *, *::before, *::after { box-sizing: border-box; }
  button, input, textarea, select { font: inherit; }
  button { cursor: pointer; }
  .app-shell { min-height: 100vh; }
  .topbar { height: 74px; padding: 0 2rem; display: flex; align-items: center;
    justify-content: space-between; border-bottom: 1px solid var(--tf-border); }
  .topbar-controls { display: flex; align-items: center; gap: 1rem; }
  .theme-selector { display: flex; align-items: center; gap: .45rem; color: var(--tf-muted);
    font-size: .78rem; }
  .theme-selector select { width: auto; min-width: 9.5rem; padding: .4rem .55rem; }
  .brand { display: flex; align-items: center; gap: .8rem; }
  .brand strong, .brand small { display: block; }
  .brand strong { letter-spacing: .02em; font-size: 1.1rem; }
  .brand small { color: var(--tf-muted); font-size: .75rem; }
  .brand-mark { display: grid; place-items: center; width: 34px; height: 34px;
    background: var(--tf-accent); color: var(--tf-bg); font-weight: 800; border-radius: 10px; }
  .connection { color: var(--tf-muted); text-transform: capitalize; font-size: .82rem; }
  .connection-dot { display: inline-block; width: 8px; height: 8px; margin-right: .45rem;
    border-radius: 50%; background: var(--tf-accent); }
  .token-clear { color: var(--tf-text); background: var(--tf-input-bg);
    border: 1px solid var(--tf-border); border-radius: var(--tf-control-radius);
    padding: .35rem .6rem; font-size: .78rem; }
  .layout { display: grid; grid-template-columns: 220px minmax(0,1fr); }
  .sidebar { padding: 1.5rem .75rem; border-right: 1px solid var(--tf-border);
    display: flex; flex-direction: column; gap: .25rem; }
  .sidebar button { border: 0; border-radius: 9px; padding: .7rem .9rem;
    background: transparent; color: var(--tf-muted); text-align: left; }
  .sidebar button:hover, .sidebar button[aria-current="page"] {
    background: var(--tf-surface); color: var(--tf-text); }
  main { width: 100%; max-width: 1360px; padding: 2.5rem 3rem 5rem; }
  h1, h2, h3, h4, p { margin-top: 0; }
  h2 { font-size: 2rem; line-height: 1.15; margin-bottom: .5rem; }
  h3 { font-size: 1rem; }
  p, small { color: var(--tf-muted); }
  .section-heading { display: flex; align-items: end; justify-content: space-between; margin-bottom: 2rem; }
  .eyebrow { color: var(--tf-accent); text-transform: uppercase; letter-spacing: .14em;
    font-size: .72rem; font-weight: 700; margin-bottom: .35rem; }
  .count { color: var(--tf-muted); font-size: .85rem; }
  .package-groups { display: grid; grid-template-columns: minmax(0, 1fr); gap: 2rem; }
  .package-group-heading { display: flex; align-items: center; justify-content: space-between;
    margin-bottom: .75rem; }
  .package-group-heading h3, .package-group-heading h4 { margin: 0; }
  .package-group-heading h3 small { display: block; font-weight: 400; }
  .integration-package-group { min-width: 0; }
  .integration-package-group > summary { cursor: pointer; justify-content: flex-start;
    gap: .65rem; margin-bottom: 0; padding: .75rem 0; list-style: none; }
  .integration-package-group > summary::-webkit-details-marker { display: none; }
  .integration-package-group > summary::before { content: '▸'; flex-shrink: 0; }
  .integration-package-group[open] > summary::before { content: '▾'; }
  .integration-package-group > summary .count { margin-left: auto; text-align: right; }
  .package-status-groups { display: grid; gap: 1.5rem; padding-top: .75rem; }
  .metrics { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 1rem; }
  .metric, .panel, .auth-panel { background: var(--tf-surface); border: 1px solid var(--tf-border);
    border-radius: var(--tf-card-radius); padding: 1.35rem; }
  .metric span, .metric strong { display: block; }
  .metric span { color: var(--tf-muted); font-size: .82rem; }
  .metric strong { font-size: 2rem; margin-top: .35rem; }
  .panel-grid { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: 1rem;
    margin-top: 1.5rem; }
  .plain-list { padding: 0; margin: 0; list-style: none; }
  .plain-list li { padding: .65rem 0; border-top: 1px solid var(--tf-border);
    display: flex; justify-content: space-between; gap: .5rem; }
  .plain-list small { display: block; }
  .plain-list .text-button { text-align: left; overflow-wrap: anywhere; }
  .plain-list .status { flex-shrink: 0; }
  .status { display: inline-block; border: 1px solid var(--tf-border); padding: .18rem .55rem;
    border-radius: 50px; font-size: .76rem; color: var(--tf-success); white-space: nowrap; }
  .table-wrap { overflow-x: auto; border: 1px solid var(--tf-border);
    border-radius: var(--tf-card-radius); }
  table { border-collapse: collapse; width: 100%; min-width: 700px; }
  th, td { text-align: left; padding: .9rem 1rem; border-bottom: 1px solid var(--tf-border); }
  th { color: var(--tf-muted); font-weight: 600; font-size: .78rem; }
  td small { display: block; }
  .source-path { overflow-wrap: anywhere; }
  tr:last-child td { border-bottom: 0; }
  .text-button { border: 0; background: transparent; color: var(--tf-accent); padding: 0;
    text-decoration: underline; }
  .empty { border: 1px dashed var(--tf-border); padding: 2rem;
    border-radius: var(--tf-card-radius); }
  .notification { border-left: 4px solid var(--tf-accent); background: var(--tf-surface);
    padding: 1rem 1.2rem; margin-bottom: 1.5rem; }
  .notification p { margin-bottom: 0; }
  .notification-list { display: grid; gap: 1rem; margin-top: 1.5rem; }
  .notification-list .notification { margin-bottom: 0; }
  .error { color: var(--tf-error); }
  .run-list { display: grid; gap: 1rem; }
  .run-heading { display: flex; justify-content: space-between; }
  .run-heading small { display: block; }
  .task-progress { display: grid; grid-template-columns: minmax(0, 1fr) 4ch;
    align-items: center; column-gap: .7rem; row-gap: .3rem; margin: .65rem 0 1rem; }
  .task-progress progress { grid-column: 1; width: 100%; accent-color: var(--tf-accent); }
  .task-progress-percent { grid-column: 2; grid-row: 1; color: var(--tf-muted);
    font-size: .78rem; font-variant-numeric: tabular-nums; text-align: right; }
  .task-progress-note { grid-column: 1; grid-row: 2; min-width: 0; color: var(--tf-muted);
    font-size: .78rem; line-height: 1.25; overflow-wrap: anywhere; }
  .task-progress-note--compact { white-space: nowrap;
    font-size: clamp(.62rem, .78vw, .74rem); letter-spacing: -.01em; }
  pre { overflow: auto; font-size: .78rem; color: var(--tf-code-text);
    background: var(--tf-code-bg); white-space: pre-wrap; }
  .auth-panel { max-width: 480px; margin: 3rem auto; }
  .auth-panel form { display: grid; gap: .6rem; }
  fieldset { min-width: 0; }
  legend { color: var(--tf-text); font-weight: 700; padding: 0 .3rem; }
  .option-row { display: flex; gap: .65rem; align-items: start; padding: .55rem 0;
    border-top: 1px solid var(--tf-border); }
  .option-row small { display: block; }
  .form-panel .tmdb-poster-controls { display: flex; flex-wrap: wrap; align-items: end;
    gap: .75rem 1rem; margin-top: .8rem; padding: .8rem 0;
    border-top: 1px solid var(--tf-border); }
  .form-panel .tmdb-poster-control { display: grid; gap: .35rem; margin: 0; }
  .form-panel .tmdb-poster-control--toggle { display: flex; flex-direction: row;
    align-items: center; gap: .5rem; padding-bottom: .55rem; }
  .form-panel .tmdb-poster-control input[type="checkbox"] { display: inline-block;
    width: auto; margin: 0; }
  .form-panel .tmdb-poster-control select { width: auto; padding: .45rem .65rem; }
  .tmdb-candidate > input[type="radio"] { flex: none; width: auto; margin-top: .35rem; }
  .tmdb-candidate-poster { flex: none; align-self: start; border-radius: 7px;
    border: 1px solid var(--tf-border); object-fit: cover; }
  .tmdb-candidate-copy { min-width: 0; }
  .tmdb-result { margin: 0 0 1rem; }
  .tmdb-result strong, .tmdb-result p { display: block; margin: 0 0 .45rem; }
  .tmdb-result-links { margin-top: .7rem; }
  .intro-skip-review { margin: 1rem 0; padding: 1rem; border: 1px solid var(--tf-border); border-radius: 10px; }
  .intro-skip-review > details { margin-top: .8rem; border-top: 1px solid var(--tf-border); padding-top: .7rem; }
  .intro-skip-review > details > summary { cursor: pointer; font-weight: 700; }
  .intro-skip-setting-group { margin-top: .8rem; border: 1px solid var(--tf-border); border-radius: 8px; padding: .8rem; }
  .intro-skip-file-list { max-height: 24rem; overflow: auto; }
  .preset-list { display: grid; gap: 0; margin: 0; padding: 0; list-style: none; }
  .preset-list > li { padding: 1rem 0; border-top: 1px solid var(--tf-border); }
  .preset-list > li:first-child { padding-top: .35rem; border-top: 0; }
  .preset-list > li:last-child { padding-bottom: .35rem; }
  .preset-list > li > small { margin-left: .35rem; }
  .preset-list > li > p { margin: .3rem 0 .75rem; }
  .task-order { padding-left: 1.4rem; }
  .task-order li { padding: .45rem 0; }
  .task-order small { display: block; }
  .inline-actions { display: inline-flex; gap: .25rem; margin-left: .5rem; }
  .inline-actions button, .action-row button, .form-panel button:not(.primary-button) {
    color: var(--tf-text); background: var(--tf-input-bg); border: 1px solid var(--tf-border);
    border-radius: var(--tf-control-radius); padding: .3rem .55rem; }
  .form-panel { margin-top: 1.5rem; }
  .form-panel label { display: block; margin: .8rem 0 .3rem; }
  .form-panel input, .form-panel textarea { display: block; width: 100%; }
  .form-panel .option-row { display: flex; }
  .form-panel .option-row input[type="checkbox"] { width: auto; flex: none; }
  .task-fields { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .75rem 1.5rem; }
  .task-field input, .task-field select { display: block; width: 100%; }
  .task-field small { display: block; margin-top: .4rem; }
  .form-panel .primary-button { margin-top: 1rem; }
  .action-row { display: flex; flex-wrap: wrap; gap: .5rem; }
  button:disabled { opacity: .55; cursor: not-allowed; }
  input, textarea, select { background: var(--tf-input-bg); color: var(--tf-text);
    border: 1px solid var(--tf-border); border-radius: var(--tf-control-radius); padding: .7rem; }
  form button, .primary-button { background: var(--tf-accent); color: var(--tf-bg);
    border: 0; border-radius: var(--tf-control-radius); padding: .7rem 1rem; font-weight: 700; }
  input:focus, textarea:focus, select:focus, button:focus-visible,
  a:focus-visible, summary:focus-visible { outline: 2px solid var(--tf-focus); outline-offset: 3px; }
  @media (max-width: 900px) { .metrics { grid-template-columns: repeat(2,1fr); }
    .layout { grid-template-columns: 1fr; } .sidebar { flex-direction: row; flex-wrap: wrap;
      border-right: 0; border-bottom: 1px solid var(--tf-border); }
    main { padding: 1.5rem; } }
  @media (max-width: 640px) {
    :host { width: 100%; min-width: 0; max-width: 100%; overflow-x: hidden; }
    .app-shell, .layout, main, main > *, section, fieldset, .panel, .metric,
    .form-panel, .run-list, .run-heading, .task-progress, .task-run, details,
    details > *, .section-heading > div, .run-heading > div, ul, li {
      min-width: 0;
      max-width: 100%;
    }
    .panel, .task-run { width: 100%; overflow-x: hidden; }
    h2, h3, h4, p, strong, small, summary, li {
      overflow-wrap: anywhere;
      word-break: break-word;
    }
    pre { width: 100%; max-width: 100%; overflow-x: hidden;
      white-space: pre-wrap; overflow-wrap: anywhere; word-break: break-word; }
    .topbar { min-height: 52px; height: auto; padding: .3rem .6rem; gap: .4rem; }
    .brand { gap: .45rem; }
    .brand-mark { width: 30px; height: 30px; border-radius: 8px; }
    .brand small { display: none; }
    .topbar-controls { min-width: 0; gap: .35rem; }
    .theme-selector { min-width: 0; }
    .theme-selector span { display: none; }
    .theme-selector select { min-width: 0; width: 7rem; max-width: 32vw; padding: .35rem; }
    .token-clear { padding: .35rem .45rem; }
    .connection { width: 9px; overflow: hidden; font-size: 0; }
    .connection-dot { margin: 0; }
    .sidebar { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr));
      padding: .35rem; gap: .2rem; }
    .sidebar button { min-width: 0; padding: .42rem .3rem; text-align: center;
      overflow-wrap: anywhere; font-size: .82rem; }
    .sidebar .option-row { grid-column: 1 / -1; }
    main { width: 100%; padding: .75rem .6rem 3.5rem; overflow-x: hidden; }
    h2 { font-size: 1.45rem; }
    .section-heading, .package-group-heading, .run-heading, .plain-list li {
      align-items: flex-start; flex-wrap: wrap; gap: .35rem .6rem; }
    .section-heading { margin-bottom: .8rem; }
    .metric, .panel, .auth-panel { padding: .8rem; }
    .metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .55rem; }
    .metric strong { margin-top: .15rem; font-size: 1.55rem; }
    .panel-grid, .task-fields { grid-template-columns: minmax(0, 1fr); gap: .65rem; }
    .panel-grid, .form-panel { margin-top: .8rem; }
    .plain-list li, .option-row, .task-order li { padding-top: .35rem; padding-bottom: .35rem; }
    .run-list { gap: .65rem; }
    .task-progress-note--compact { white-space: normal; }
    .source-path, .notification, textarea, input, select {
      max-width: 100%; overflow-wrap: anywhere; }
    .inline-actions { display: flex; flex-wrap: wrap; margin: .45rem 0 0; }
    .action-row { flex-wrap: wrap; }
    .table-wrap { overflow: visible; border: 0; border-radius: 0; }
    table, thead, tbody, tr, th, td { display: block; width: 100%; min-width: 0; }
    thead { position: absolute; width: 1px; height: 1px; overflow: hidden;
      clip: rect(0 0 0 0); }
    tbody { display: grid; gap: .5rem; }
    tr { padding: .2rem .65rem; border: 1px solid var(--tf-border);
      border-radius: var(--tf-card-radius); background: var(--tf-surface); }
    td { display: grid; grid-template-columns: minmax(5.2rem, 34%) minmax(0, 1fr);
      gap: .55rem; padding: .4rem 0; border-bottom: 1px solid var(--tf-border);
      overflow-wrap: anywhere; }
    td::before { content: attr(data-mobile-label); color: var(--tf-muted);
      font-size: .72rem; font-weight: 700; text-transform: uppercase;
      letter-spacing: .04em; }
    td:last-child { border-bottom: 0; }
  }
`, Ot = s`
  :host {
    color-scheme: dark;
    --tf-bg: #0b1522;
    --tf-surface: #132236;
    --tf-border: #2a4058;
    --tf-text: #e9f1f9;
    --tf-muted: #9eb1c6;
    --tf-accent: #7ddac0;
    --tf-input-bg: #0b1522;
    --tf-code-bg: #0b1522;
    --tf-code-text: #9eb1c6;
    --tf-error: #ffb2ab;
    --tf-success: #7ddac0;
    --tf-warning: #e0c78c;
    --tf-selected: #132236;
    --tf-focus: #7ddac0;
    --tf-card-radius: 13px;
    --tf-control-radius: 8px;
    --tf-font-family: Inter, system-ui, sans-serif;
  }

  :host([theme="light"]) {
    color-scheme: light;
    --tf-bg: #f4f8fc;
    --tf-surface: #ffffff;
    --tf-border: #cad6e2;
    --tf-text: #10243a;
    --tf-muted: #48627d;
    --tf-accent: #126c5b;
    --tf-input-bg: #ffffff;
    --tf-code-bg: #edf3f8;
    --tf-code-text: #29445f;
    --tf-error: #9b241c;
    --tf-success: #126c5b;
    --tf-selected: #e5f3ef;
    --tf-focus: #126c5b;
  }

  :host([theme="dark"]) {
    color-scheme: dark;
  }

  :host([theme="system"]) {
    color-scheme: light dark;
  }

  @media (prefers-color-scheme: light) {
    :host([theme="system"]) {
      --tf-bg: #f4f8fc;
      --tf-surface: #ffffff;
      --tf-border: #cad6e2;
      --tf-text: #10243a;
      --tf-muted: #48627d;
      --tf-accent: #126c5b;
      --tf-input-bg: #ffffff;
      --tf-code-bg: #edf3f8;
      --tf-code-text: #29445f;
      --tf-error: #9b241c;
      --tf-success: #126c5b;
      --tf-selected: #e5f3ef;
      --tf-focus: #126c5b;
    }
  }

  :host([theme="jspider"]) {
    color-scheme: dark;
    --tf-bg: #111d27;
    --tf-surface: #1b2a35;
    --tf-border: #344651;
    --tf-text: #edf4f5;
    --tf-muted: #a5b7c1;
    --tf-accent: #6ce5be;
    --tf-input-bg: #0e1922;
    --tf-code-bg: #0b151d;
    --tf-code-text: #c9f7e9;
    --tf-error: #ffc1b8;
    --tf-success: #b7f1db;
    --tf-warning: #e0c78c;
    --tf-selected: #142b2b;
    --tf-focus: #6ce5be;
    --tf-card-radius: 10px;
    --tf-control-radius: 8px;
    --tf-font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
  }

  :host([theme="jspider"]) .topbar {
    background: #111d27;
  }
  :host([theme="jspider"]) .brand strong::after {
    content: '.';
    color: var(--tf-accent);
  }
  :host([theme="jspider"]) .sidebar button:hover,
  :host([theme="jspider"]) .sidebar button[aria-current="page"] {
    background: var(--tf-selected);
    box-shadow: inset 3px 0 #478d7b;
  }
  :host([theme="jspider"]) .metric,
  :host([theme="jspider"]) .panel,
  :host([theme="jspider"]) .auth-panel,
  :host([theme="jspider"]) .table-wrap {
    box-shadow: 0 8px 24px #0002;
  }
  :host([theme="jspider"]) .eyebrow,
  :host([theme="jspider"]) th,
  :host([theme="jspider"]) .preview-label {
    color: var(--tf-muted);
    font-size: .68rem;
    font-weight: 700;
    letter-spacing: .14em;
    text-transform: uppercase;
  }
  :host([theme="jspider"]) .status {
    border-color: #478d7b;
  }
  :host([theme="jspider"]) pre,
  :host([theme="jspider"]) code,
  :host([theme="jspider"]) .source-path,
  :host([theme="jspider"]) .task-progress-note {
    font-family: ui-monospace, Consolas, monospace;
  }
`, kt = "taskflow-theme", At = [
	{
		value: "system",
		label: "System"
	},
	{
		value: "dark",
		label: "TaskFlow Dark"
	},
	{
		value: "light",
		label: "TaskFlow Light"
	},
	{
		value: "jspider",
		label: "JSpider"
	}
], jt = (e) => At.some((t) => t.value === e), Mt = () => {
	try {
		return typeof window > "u" ? null : window.localStorage;
	} catch {
		return null;
	}
};
function Nt(e = Mt()) {
	if (!e) return "system";
	try {
		let t = e.getItem(kt);
		return jt(t) ? t : "system";
	} catch {
		return "system";
	}
}
function Pt(e, t = Mt()) {
	if (t) try {
		t.setItem(kt, e);
	} catch {}
}
//#endregion
//#region src/workflow-presentation.ts
function Ft(e) {
	return e === "waiting_packages" ? "Waiting for packages" : e;
}
function It(e, t) {
	let n = e.creation_payload.packages, r = Array.isArray(n) ? n.filter((e) => typeof e == "string") : [], i = new Map(t.map((e) => [e.id, e])), a = r.flatMap((t) => {
		let n = i.get(t);
		return n?.workflow_id === e.id && n.status === "ready" ? [] : [{
			id: t,
			name: n?.display_name || t,
			status: n?.status || "unavailable",
			note: n ? n.workflow_id === e.id ? n.note : "Package association unavailable" : "Package unavailable"
		}];
	});
	return {
		ready: r.length - a.length,
		total: r.length,
		blockers: a
	};
}
function B(e, t = "—") {
	let n = e.creation_payload.workflow_name;
	return typeof n == "string" && n.trim() ? n : t;
}
function Lt(e, t) {
	let n = `Workflow ${e.id} (${B(e)})`;
	if (e.status === "awaiting_input") {
		let r = t.filter((t) => t.workflow_id === e.id && t.status === "awaiting_input"), i = r[0]?.task_name;
		return {
			title: "Workflow requires intervention",
			message: `${n}: ${i ? `stage ${i} requires input for ${r.length} task run(s)` : "requires operator input"}. Review and resume the workflow.`
		};
	}
	let r = e.cleanup;
	if (!r || r.status !== "failed") return null;
	let i = r.error;
	return {
		title: "Workflow cleanup failed",
		message: `${n}: ${i && typeof i == "object" && !Array.isArray(i) && typeof i.message == "string" ? i.message : "Review the cleanup error and retry the purge."}`
	};
}
//#endregion
//#region src/views/dashboard.ts
function Rt(e, t) {
	let n = e.readyPackages.length, r = e.workflows.filter((e) => [
		"queued",
		"starting",
		"running"
	].includes(e.status)).length, i = e.workflows.map((t) => Lt(t, e.taskRuns)).filter((e) => e !== null), a = e.workflows.filter((e) => [
		"warning",
		"awaiting_input",
		"failed"
	].includes(e.status) || e.cleanup?.status === "failed").length;
	return j`<section aria-labelledby="dashboard-title">
    <div class="section-heading"><div><p class="eyebrow">Overview</p><h2 id="dashboard-title">Dashboard</h2></div></div>
    ${e.loading ? j`<p role="status">Loading current state…</p>` : null}
    ${e.error ? j`<p role="alert" class="error">${e.error}</p>` : null}
    <div class="metrics">
      <div class="metric"><span>Ready packages</span><strong>${n}</strong></div>
      <div class="metric"><span>Active workflows</span><strong>${r}</strong></div>
      <div class="metric"><span>Needs attention</span><strong>${a}</strong></div>
      <div class="metric"><span>Loaded tasks</span><strong>${e.tasks.length}</strong></div>
    </div>
    <div class="panel-grid">
      <section class="panel"><h3>Available tasks</h3>
        ${e.tasks.length ? j`<ul class="plain-list">${e.tasks.map((e) => j`
          <li><strong>${e.name}</strong><small>${e.description}</small></li>
        `)}</ul>` : j`<p>No tasks loaded.</p>`}
      </section>
      <section class="panel"><h3>Recent workflows</h3>
        ${e.workflows.length ? j`<ul class="plain-list">${e.workflows.slice(-5).reverse().map((e) => j`
          <li><span><button class="text-button" type="button" @click=${() => t(e.id)}>${B(e, e.id)}</button><small>${e.id}</small></span>
            <span class="status">${e.status}</span></li>
        `)}</ul>` : j`<p>No workflows yet.</p>`}
      </section>
    </div>
    ${i.length ? j`<div class="notification-list">${i.map((e) => j`
      <aside class="notification" role="alert"><strong>${e.title}</strong>
        <p>${e.message}</p></aside>
    `)}</div>` : null}
  </section>`;
}
//#endregion
//#region node_modules/lit-html/development/directive.js
var zt = {
	ATTRIBUTE: 1,
	CHILD: 2,
	PROPERTY: 3,
	BOOLEAN_ATTRIBUTE: 4,
	EVENT: 5,
	ELEMENT: 6
}, Bt = (e) => (...t) => ({
	_$litDirective$: e,
	values: t
}), Vt = class {
	constructor(e) {}
	get _$isConnected() {
		return this._$parent._$isConnected;
	}
	_$initialize(e, t, n) {
		this.__part = e, this._$parent = t, this.__attributeIndex = n;
	}
	_$resolve(e, t) {
		return this.update(e, t);
	}
	update(e, t) {
		return this.render(...t);
	}
}, { _ChildPart: Ht } = tt, V = window.ShadyDOM?.inUse && window.ShadyDOM?.noPatch === !0 ? window.ShadyDOM.wrap : (e) => e, Ut = () => document.createComment(""), H = (e, t, n) => {
	let r = V(e._$startNode).parentNode, i = t === void 0 ? e._$endNode : t._$startNode;
	if (n === void 0) n = new Ht(V(r).insertBefore(Ut(), i), V(r).insertBefore(Ut(), i), e, e.options);
	else {
		let t = V(n._$endNode).nextSibling, a = n._$parent, o = a !== e;
		if (o) {
			n._$reparentDisconnectables?.(e), n._$parent = e;
			let t;
			n._$notifyConnectionChanged !== void 0 && (t = e._$isConnected) !== a._$isConnected && n._$notifyConnectionChanged(t);
		}
		if (t !== i || o) {
			let e = n._$startNode;
			for (; e !== t;) {
				let t = V(e).nextSibling;
				V(r).insertBefore(e, i), e = t;
			}
		}
	}
	return n;
}, U = (e, t, n = e) => (e._$setValue(t, n), e), Wt = {}, Gt = (e, t = Wt) => e._$committedValue = t, Kt = (e) => e._$committedValue, qt = (e) => {
	e._$clear(), e._$startNode.remove();
}, Jt = (e, t, n) => {
	let r = /* @__PURE__ */ new Map();
	for (let i = t; i <= n; i++) r.set(e[i], i);
	return r;
}, Yt = Bt(class extends Vt {
	constructor(e) {
		if (super(e), e.type !== zt.CHILD) throw Error("repeat() can only be used in text expressions");
	}
	_getValuesAndKeys(e, t, n) {
		let r;
		n === void 0 ? n = t : t !== void 0 && (r = t);
		let i = [], a = [], o = 0;
		for (let t of e) i[o] = r ? r(t, o) : o, a[o] = n(t, o), o++;
		return {
			values: a,
			keys: i
		};
	}
	render(e, t, n) {
		return this._getValuesAndKeys(e, t, n).values;
	}
	update(e, [t, n, r]) {
		let i = Kt(e), { values: a, keys: o } = this._getValuesAndKeys(t, n, r);
		if (!Array.isArray(i)) return this._itemKeys = o, a;
		let s = this._itemKeys ??= [], c = [], l, u, d = 0, f = i.length - 1, p = 0, m = a.length - 1;
		for (; d <= f && p <= m;) if (i[d] === null) d++;
		else if (i[f] === null) f--;
		else if (s[d] === o[p]) c[p] = U(i[d], a[p]), d++, p++;
		else if (s[f] === o[m]) c[m] = U(i[f], a[m]), f--, m--;
		else if (s[d] === o[m]) c[m] = U(i[d], a[m]), H(e, c[m + 1], i[d]), d++, m--;
		else if (s[f] === o[p]) c[p] = U(i[f], a[p]), H(e, i[d], i[f]), f--, p++;
		else if (l === void 0 && (l = Jt(o, p, m), u = Jt(s, d, f)), !l.has(s[d])) qt(i[d]), d++;
		else if (!l.has(s[f])) qt(i[f]), f--;
		else {
			let t = u.get(o[p]), n = t === void 0 ? null : i[t];
			if (n === null) {
				let t = H(e, i[d]);
				U(t, a[p]), c[p] = t;
			} else c[p] = U(n, a[p]), H(e, i[d], n), i[t] = null;
			p++;
		}
		for (; p <= m;) {
			let t = H(e, c[m + 1]);
			U(t, a[p]), c[p++] = t;
		}
		for (; d <= f;) {
			let e = i[d++];
			e !== null && qt(e);
		}
		return this._itemKeys = o, Gt(e, c), M;
	}
}), Xt = /^(application|audio|font|image|message|model|multipart|text|video)\/[-!#$%&'+.^_`|~0-9a-z]+$/;
function Zt(e, t) {
	if (!t.some((t) => t.id === e.integration_id && t.type === "filesystem")) return null;
	let n = e.details;
	if (!n || n.schema_version !== 1) return null;
	let r = n.file, i = n.mime_type;
	return typeof r != "string" || !r.startsWith("/") || r.includes("\0") || r.split("/").includes("..") || typeof i != "string" || !Xt.test(i) || i === "application/octet-stream" ? null : {
		file: r,
		mimeType: i
	};
}
//#endregion
//#region src/package-groups.ts
var Qt = new Intl.Collator("en", {
	numeric: !0,
	sensitivity: "base"
});
function $t(e, t) {
	let n = new Map(t.map((e) => [e.id, e.code])), r = /* @__PURE__ */ new Map();
	for (let t of e) {
		let e = t.integration_id || "", i = r.get(e);
		i || (i = {
			id: e,
			label: n.get(e) || e || "Unknown integration",
			packages: []
		}, r.set(e, i)), i.packages.push(t);
	}
	let i = (e) => typeof e.details?.file == "string" ? e.details.file : "";
	for (let e of r.values()) e.packages.sort((e, t) => Qt.compare(e.display_name, t.display_name) || Qt.compare(i(e), i(t)) || e.id.localeCompare(t.id));
	return [...r.values()].sort((e, t) => Qt.compare(e.label, t.label) || e.id.localeCompare(t.id));
}
//#endregion
//#region src/views/packages.ts
var en = [
	"ready",
	"waiting",
	"preparing",
	"needs_attention"
], tn = /* @__PURE__ */ new Map([
	["ready", "Ready"],
	["waiting", "Waiting"],
	["preparing", "Preparing"],
	["needs_attention", "Needs attention"],
	["unavailable", "Unavailable"]
]);
function nn(e, t, n = !1) {
	let r = n ? e.packages : e.packages.filter((e) => e.status !== "unavailable"), i = $t(r, e.integrations);
	return j`<section aria-labelledby="packages-title">
    <div class="section-heading"><div><p class="eyebrow">Inputs</p><h2 id="packages-title">Packages</h2></div>
      <span class="count">${r.length} total</span></div>
    <div class="package-groups">${Yt(i, (e) => e.id, (n) => {
		let r = /* @__PURE__ */ new Map();
		for (let e of n.packages) {
			let t = r.get(e.status) || [];
			t.push(e), r.set(e.status, t);
		}
		let i = [...r.keys()].filter((e) => !en.includes(e) && e !== "unavailable").sort(), a = [
			...en,
			...i,
			"unavailable"
		].filter((e) => r.has(e));
		return j`<details class="integration-package-group" data-integration-id=${n.id}>
        <summary class="package-group-heading"><h3>${n.label}</h3>
          <span class="count">${n.packages.length} ${n.packages.length === 1 ? "package" : "packages"}</span></summary>
        <div class="package-status-groups">${a.map((i, a) => {
			let o = r.get(i), s = `packages-${n.id}-status-${a}`;
			return j`<section aria-labelledby=${s}>
            <div class="package-group-heading"><h4 id=${s}>${tn.get(i) || i}</h4>
              <span class="count">${o.length} ${o.length === 1 ? "package" : "packages"}</span></div>
            <div class="table-wrap"><table>
              <thead><tr><th scope="col">Package</th><th scope="col">Status</th><th scope="col">Integration</th><th scope="col">Workflow</th><th scope="col">Note</th></tr></thead>
              <tbody>${o.map((n) => {
				let r = Zt(n, e.integrations), i = e.integrations.find((e) => e.id === n.integration_id), a = e.workflows.find((e) => e.id === n.workflow_id);
				return j`<tr>
                  <td><strong>${n.display_name}</strong><small>${n.id}</small>
                    ${r ? j`<small class="source-path">${r.file}</small><small>${r.mimeType}</small>` : null}</td>
                  <td><span class="status">${n.status}</span></td>
                  <td><button class="text-button" type="button" @click=${() => t(n.integration_id)}>${i?.code || n.integration_id}</button>
                    ${i ? j`<small>${n.integration_id}</small>` : null}</td>
                  <td>${a ? j`<strong>${B(a)}</strong><small>${a.id}</small>` : n.workflow_id || "Unclaimed"}</td><td>${n.note}</td>
                </tr>`;
			})}</tbody>
            </table></div>
          </section>`;
		})}</div>
      </details>`;
	})}</div>
    ${r.length ? null : j`<p class="empty">No packages are available.</p>`}
  </section>`;
}
//#endregion
//#region src/views/integrations.ts
function rn(e, t = () => {}, n = !1) {
	return j`<section aria-labelledby="integrations-title">
    <div class="section-heading"><div><p class="eyebrow">Providers</p><h2 id="integrations-title">Integrations</h2></div></div>
    ${e.integrationDetail ? j`<section class="panel" aria-label="Integration detail">
      <h3>${e.integrationDetail.code}</h3>
      <p>Record ${e.integrationDetail.id} · ${e.integrationDetail.type} · ${e.integrationDetail.status}</p>
      <p>${e.integrationDetail.note}</p>
      <pre>${JSON.stringify(e.integrationDetail.details, null, 2)}</pre>
    </section>` : null}
    ${e.integrations.length ? j`<div class="table-wrap"><table>
      <thead><tr><th scope="col">Code</th><th scope="col">Type</th><th scope="col">Status</th><th scope="col">Note</th><th scope="col">Action</th></tr></thead>
      <tbody>${e.integrations.map((e) => j`<tr>
        <td><strong>${e.code}</strong><small>${e.id}</small></td><td>${e.type}</td>
        <td><span class="status">${e.status}</span></td><td>${e.note}</td>
        <td><button class="text-button" type="button" ?disabled=${n}
          @click=${() => t(e.id)}>Force reconciliation</button></td>
      </tr>`)}</tbody>
    </table></div>` : j`<p class="empty">No live integrations are configured.</p>`}
  </section>`;
}
//#endregion
//#region src/views/workflows.ts
function an(e, t, n = !1) {
	let r = new Set(e.integrations.filter((e) => e.type === "filesystem").map((e) => e.id)), i = new Map(e.packages.map((e) => [e.id, e])), a = n ? e.workflows : e.workflows.filter((e) => {
		if (e.status === "waiting_packages" || e.cleanup?.origin === "cancel") return !0;
		let t = e.creation_payload.packages;
		return !Array.isArray(t) || !t.some((t) => {
			if (typeof t != "string") return !1;
			let n = i.get(t);
			return n?.status === "unavailable" && (!r.has(n.integration_id) || n.workflow_id !== e.id);
		});
	});
	return j`<section aria-labelledby="workflows-title">
    <div class="section-heading"><div><p class="eyebrow">Execution</p><h2 id="workflows-title">Workflows</h2></div>
      <span class="count">${a.length} total</span></div>
    ${a.length ? j`<div class="table-wrap"><table>
      <thead><tr><th scope="col">ID</th><th scope="col">Name</th><th scope="col">Status</th><th scope="col">Tasks</th><th scope="col">Note</th><th scope="col">Updated</th></tr></thead>
      <tbody>${[...a].reverse().map((e) => j`<tr>
        <td><button class="text-button" type="button" @click=${() => t(e.id)}>${e.id}</button></td>
        <td>${B(e)}</td>
        <td><span class="status">${Ft(e.status)}</span></td>
        <td>${Array.isArray(e.creation_payload.tasks) ? e.creation_payload.tasks.join(" → ") : "—"}</td>
        <td>${e.note}</td><td>${e.updated_at || "—"}</td>
      </tr>`)}</tbody>
    </table></div>` : j`<p class="empty">No workflows have been created.</p>`}
  </section>`;
}
//#endregion
//#region src/views/tmdb-result.ts
var on = "https://image.tmdb.org/t/p/w154";
function sn(e) {
	let t = cn(e);
	return t ? j`<section class="option-row tmdb-candidate tmdb-result" aria-label="Resolved TMDB identity">
    ${t.posterPath ? j`<img class="tmdb-candidate-poster"
      src=${`${on}${t.posterPath}`} alt=${`${t.title} poster`}
      width="154" height="231" loading="lazy" decoding="async">` : null}
    <div class="tmdb-candidate-copy">
      <strong>${t.title} · ${t.year}</strong>
      <small>Original title: ${t.originalTitle}</small>
      ${t.overview ? j`<p>${t.overview}</p>` : null}
      <small class="tmdb-result-links">
        <a href=${`https://www.themoviedb.org/${t.mediaKind}/${t.tmdbId}`}
          target="_blank" rel="noopener noreferrer">TMDB ${t.tmdbId}</a>
        ${t.imdbId ? j` · <a href=${`https://www.imdb.com/title/${encodeURIComponent(t.imdbId)}/`}
          target="_blank" rel="noopener noreferrer">IMDb ${t.imdbId}</a>` : null}
        ${t.tvdbId ? j` · <a href=${`https://thetvdb.com/dereferrer/series/${t.tvdbId}`}
          target="_blank" rel="noopener noreferrer">TVDB ${t.tvdbId}</a>` : null}
      </small>
    </div>
  </section>` : null;
}
function cn(e) {
	if (e.task_name !== "tmdb" || e.status !== "succeeded") return null;
	let t = un(e.outcome_payload?.output), n = ln(e.input_payload);
	if (!t || !n) return null;
	let r = fn(t.tmdb_id), i = dn(t.title), a = dn(t.original_title), o = fn(t.year);
	if (!r || !i || !a || !o || o > 9999) return null;
	let s = pn(t.poster_path) ? t.poster_path : void 0;
	return {
		mediaKind: n,
		tmdbId: r,
		title: i,
		originalTitle: a,
		year: o,
		overview: dn(t.overview),
		posterPath: s,
		imdbId: dn(t.imdb_id),
		tvdbId: fn(t.tvdb_id)
	};
}
function ln(e) {
	if (e.media_kind === "movie" || e.media_kind === "tv") return e.media_kind;
	let t = e.workflow_input;
	if (!Array.isArray(t)) return null;
	let n = t.map((e) => un(e)?.media_kind).filter((e) => e === "movie" || e === "tv");
	return n.length && n.every((e) => e === n[0]) ? n[0] : null;
}
function un(e) {
	return typeof e == "object" && e && !Array.isArray(e) ? e : null;
}
function dn(e) {
	return typeof e == "string" && e.trim() ? e.trim() : void 0;
}
function fn(e) {
	return Number.isInteger(e) && Number(e) > 0 ? Number(e) : void 0;
}
function pn(e) {
	return typeof e == "string" && e.startsWith("/") && !e.startsWith("//") && !/[\\?#]/.test(e);
}
//#endregion
//#region src/views/workflow-detail.ts
function mn(e, t) {
	let n = e.workflows.find((e) => e.id === t);
	if (!n) return j`<section><h2>Workflow not found</h2><p>Refresh to load its current state.</p></section>`;
	let r = e.taskRuns.filter((e) => e.workflow_id === t), i = Lt(n, r), a = It(n, e.packages);
	return j`<section aria-labelledby="workflow-title">
    <div class="section-heading"><div><p class="eyebrow">Workflow detail</p>
      <h2 id="workflow-title">${B(n)}</h2><small>${n.id}</small></div>
      <span class="status">${Ft(n.status)}</span></div>
    <p>${n.note}</p>
    ${i ? j`<aside class="notification" role="alert"><strong>${i.title}</strong>
      <p>${i.message}</p></aside>` : null}
    ${n.status === "queued" && n.queued_operation ? j`<p>Waiting for capacity to ${n.queued_operation}.</p>` : null}
    ${n.status === "waiting_packages" ? j`<section class="panel" aria-label="Package readiness">
      <h3>Waiting for packages</h3>
      <p>${a.ready} / ${a.total} packages ready.</p>
      <ul>${a.blockers.map((e) => j`<li>
        <strong>${e.name}</strong> · ${e.id} · ${e.status}
        ${e.note ? j`<p>${e.note}</p>` : null}
      </li>`)}</ul>
      <p>Starts automatically when every package is ready. Cancel to release the selected packages.</p>
    </section>` : null}
    <div class="panel-grid">
      <section class="panel"><details><summary>Request JSON</summary><pre>${JSON.stringify(n.creation_payload, null, 2)}</pre></details></section>
      <section class="panel"><details><summary>Current runtime JSON</summary><pre>${JSON.stringify(n.runtime_payload, null, 2)}</pre></details></section>
    </div>
    ${n.cleanup ? j`<section class="panel"><h3>Cleanup</h3>
      <pre>${JSON.stringify(n.cleanup, null, 2)}</pre>
    </section>` : null}
    <h3>Task runs</h3>
    ${r.length ? j`<div class="run-list">${r.map((e) => j`
      <article class="panel task-run">
        <div class="run-heading"><div><strong>${e.task_name}</strong><small>${e.id}${e.input_index === null ? "" : ` · item ${e.input_index + 1}`}</small></div>
          <span class="status">${e.status}</span></div>
        <div class="task-progress">
          <progress max="100" value=${e.progress || 0} aria-label="${e.task_name} progress"></progress>
          <span class="task-progress-percent">${e.progress || 0}%</span>
          <small class="task-progress-note${e.task_name === "intro-skip" ? " task-progress-note--compact" : ""}">${e.note}</small>
        </div>
        ${sn(e)}
        <details><summary>Input and outcome</summary>
          <h4>Input</h4><pre>${JSON.stringify(e.input_payload, null, 2)}</pre>
          <h4>Outcome</h4><pre>${JSON.stringify(e.outcome_payload, null, 2)}</pre>
        </details>
      </article>
    `)}</div>` : j`<p class="empty">No task runs yet.</p>`}
  </section>`;
}
//#endregion
//#region src/workflow-name.ts
function hn(e) {
	return e.normalize("NFKD").replace(/[^\x00-\x7F]/g, "").replace(/\s+/g, "_").replace(/[^A-Za-z0-9_-]/g, "").replace(/[_-]+/g, (e) => e.includes("-") ? "-" : "_").replace(/^[_-]+|[_-]+$/g, "");
}
//#endregion
//#region src/views/task-inputs.ts
var gn = [
	"tmdb",
	"unrar",
	"extract_dvd_iso",
	"media_analysis",
	"renamer",
	"intro-skip",
	"move"
], _n = /* @__PURE__ */ new Set([
	"preset",
	"packages",
	"tasks",
	"workflow_input",
	"artifacts",
	"results"
]), vn = /* @__PURE__ */ new Set([
	"__proto__",
	"constructor",
	"prototype"
]);
function yn(e) {
	let t = (e) => {
		let t = gn.indexOf(e);
		return t < 0 ? gn.length : t;
	};
	return [...e].sort((e, n) => t(e.name) - t(n.name) || e.name.localeCompare(n.name));
}
function bn(e, t, n, r) {
	if (!n) return e.filter((e) => e !== t);
	if (e.includes(t)) return [...e];
	let i = [...e, t];
	return r ? t === "extract_dvd_iso" || t === "unrar" ? xn(i) : i : yn(i.map((e) => ({
		name: e,
		description: "",
		parallel: !1,
		input_fields: []
	}))).map((e) => e.name);
}
function xn(e) {
	if (!e.includes("unrar") || !e.includes("extract_dvd_iso")) return e;
	let t = e.filter((e) => e !== "extract_dvd_iso");
	return t.splice(t.indexOf("unrar") + 1, 0, "extract_dvd_iso"), t;
}
function Sn(e, t, n, r) {
	if (!n) return [];
	let i = yn(t).map((e) => e.name);
	return xn([...new Set(r ? [...e.filter((e) => i.includes(e)), ...i] : i)]);
}
function Cn(e) {
	let t;
	try {
		t = JSON.parse(e.trim() || "{}");
	} catch {
		throw Error("Task data must be valid JSON");
	}
	if (!W(t)) throw Error("Task data must be a JSON object");
	for (let e of Object.keys(t)) if (_n.has(e) || vn.has(e)) throw Error(`Task data cannot override ${e}`);
	return t;
}
function W(e) {
	return typeof e == "object" && !!e && !Array.isArray(e);
}
function wn(e) {
	return typeof e == "string" && e.length > 0 && !e.includes(".") && !vn.has(e);
}
var Tn = {
	key: "media_kind",
	path: "media_kind",
	label: "Media kind",
	type: "string",
	description: "Optional. Shared by all tasks. Overrides media_kind supplied by the integration.",
	unsetLabel: "Not specified",
	choices: [{
		value: "movie",
		label: "Movie"
	}, {
		value: "tv",
		label: "TV series"
	}]
}, En = {
	key: "cleanup_on_success",
	path: "cleanup_on_success",
	label: "Cleanup after success",
	type: "boolean",
	unsetLabel: "Use workflow default",
	description: "Default automatic cleanup for workflows created from this preset."
};
function Dn(e, t) {
	let n = t.split("."), r = e;
	for (let e = 0; e < n.length - 1; e += 1) {
		let t = n[e];
		if (!Object.hasOwn(r, t)) return { value: void 0 };
		if (!W(r[t])) return {
			value: void 0,
			error: `${n.slice(0, e + 1).join(".")} must be a JSON object. Edit it in the JSON editor.`
		};
		r = r[t];
	}
	let i = n[n.length - 1];
	return { value: Object.hasOwn(r, i) ? r[i] : void 0 };
}
function On(e) {
	return e.choices?.length ? e.choices : e.type === "boolean" ? [{
		value: !0,
		label: "Yes"
	}, {
		value: !1,
		label: "No"
	}] : [];
}
function kn(e, t, n) {
	let r = typeof e.value == "object" ? "" : String(e.value);
	return r && !r.startsWith("@choice:") && n.filter((e) => String(e.value) === r).length === 1 ? r : `@choice:${t}`;
}
function An(e, t, n) {
	let r = Cn(e), i = t.path.split(".");
	if (!i.every(wn)) throw Error("Task field path is unsafe");
	let a = n === "" ? void 0 : n, o = On(t);
	if (n !== "" && o.length) {
		let e = o.findIndex((e, t) => kn(e, t, o) === n);
		e >= 0 && (a = o[e].value);
	} else if (n !== "" && (t.type === "integer" || t.type === "number")) {
		let e = t.type === "integer" ? /^-?\d+$/ : /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/, r = Number(n);
		e.test(n) && Number.isFinite(r) && (!Number.isInteger(r) || Number.isSafeInteger(r)) && (a = r);
	} else if (n !== "" && (t.type === "object" || t.type === "array") && (a = JSON.parse(n), t.type === "object" ? !W(a) : !Array.isArray(a))) throw Error(`Input must be a JSON ${t.type}`);
	let s = (e, t) => {
		let n = i[t];
		if (t === i.length - 1) {
			a === void 0 ? delete e[n] : e[n] = a;
			return;
		}
		if (Object.hasOwn(e, n) && !W(e[n])) throw Error(`${i.slice(0, t + 1).join(".")} must be a JSON object`);
		let r = Object.hasOwn(e, n) && W(e[n]) ? e[n] : {};
		s(r, t + 1), Object.keys(r).length ? e[n] = r : delete e[n];
	};
	return s(r, 0), JSON.stringify(r, null, 2);
}
function jn(e, t, n, r, i, a, o = "") {
	let { value: s, error: c } = Dn(r, t.path), l = t.type === "object" || t.type === "array", u = s === void 0 ? "" : l ? JSON.stringify(s, null, 2) : String(s), d = `${e}-${t.path.replaceAll(".", "-")}`, f = On(t), p = f.findIndex((e) => JSON.stringify(e.value) === JSON.stringify(s)), m = p >= 0 ? kn(f[p], p, f) : u, h = p < 0 && s !== void 0 && (l ? t.type === "object" ? !W(s) : !Array.isArray(s) : s === null || typeof s == "object" || (t.type === "integer" || t.type === "number") && typeof s != "number" && typeof s != "string"), g = (e) => {
		let r = e.currentTarget;
		if (!(i || o || c || h)) try {
			let e = An(n, t, r.value);
			r.setCustomValidity(""), a(e);
		} catch {
			r.setCustomValidity(`Input must be a valid JSON ${t.type}`), r.reportValidity();
		}
	}, _ = i || !!o || !!c || h, v = c || o || (h ? `${t.path} has an unsupported JSON value. Edit it in the JSON editor.` : t.description || t.path), ee = !t.sensitive && Object.hasOwn(t, "default"), te = typeof t.default == "string" ? t.default : JSON.stringify(t.default);
	return j`<div class="task-field">
    <label for=${d}>${t.label}</label>
    ${f.length ? j`<select id=${d} name=${t.path} aria-describedby=${d + "-hint"}
      ?disabled=${_} @change=${g}>
      <option value="" .selected=${s === void 0}>${t.unsetLabel || "Use integration value or task default"}</option>
      ${s !== void 0 && p < 0 ? j`<option value=${u} selected>JSON value: ${u}</option>` : null}
      ${f.map((e, t) => j`<option value=${kn(e, t, f)}
        .selected=${s !== void 0 && m === kn(e, t, f)}>${e.label}</option>`)}
    </select>` : l ? j`<textarea id=${d} name=${t.path} rows="3"
      .value=${h ? "" : u} aria-describedby=${d + "-hint"}
      ?disabled=${_} @input=${g}></textarea>` : j`<input id=${d} name=${t.path}
      type=${t.sensitive ? "password" : "text"}
      inputmode=${t.type === "integer" ? "numeric" : t.type === "number" ? "decimal" : "text"}
      .value=${h ? "" : u} autocomplete="off" aria-describedby=${d + "-hint"}
      ?disabled=${_} @input=${g}>`}
    <small id=${d + "-hint"}>${v}</small>
    ${ee ? j`<small>Task default: ${te}</small>` : null}
  </div>`;
}
function Mn(e, t, n, r = "workflow") {
	let i = {}, a = "";
	try {
		i = Cn(e);
	} catch (e) {
		a = e instanceof Error ? e.message : "Invalid task data";
	}
	return j`<section class="panel form-panel" data-workflow-parameters aria-label="Workflow parameters">
    <h3>Workflow parameters</h3>
    <p>${r === "preset" ? "Set reusable workflow defaults. Leave fields unspecified to fill them when creating a workflow or use integration values." : "Optional root values shared by all tasks. Leave blank to use values supplied by the integration."}</p>
    ${a ? j`<p class="error" role="alert">${a}. Correct the JSON to edit these fields.</p>` : null}
    <div class="task-fields">${jn("workflow", Tn, e, i, t || !!a, n)}
      ${r === "preset" ? jn("preset", En, e, i, t || !!a, n) : null}
    </div>
  </section>`;
}
function Nn(e, t, n, r, i, a = "workflow") {
	let o = {}, s = "";
	try {
		o = Cn(n);
	} catch (e) {
		s = e instanceof Error ? e.message : "Invalid task data";
	}
	let c = wn(e.name) ? (e.input_fields || []).filter((e) => wn(e.key)) : [];
	return j`<section class="panel form-panel" data-task-parameters=${e.name}
    aria-label=${`Parameters for ${e.name}`}>
    <h3>${e.name}</h3><p>${a === "preset" ? "Set defaults for this task. You can complete them when creating a workflow; the task validates its inputs when it runs." : "All fields are optional. Unset fields use integration values, then declared task defaults."}</p>
    ${s ? j`<p class="error" role="alert">${s}. Correct the JSON to edit these fields.</p>` : null}
    <div class="task-fields">${c.map((c) => {
		let l = (c.unavailable_with_tasks || []).filter((e) => t.includes(e)), u = l.length ? `Unavailable while ${l.join(", ")} is selected. Existing values are preserved; use the JSON editor to remove them.` : "";
		return jn(e.name, {
			...c,
			path: e.name + "." + c.key,
			...a === "preset" ? { unsetLabel: "No preset default" } : {}
		}, n, o, r || !!s, i, u);
	})}</div>
    ${c.length ? null : j`<p>Use the JSON editor to provide data for this task.</p>`}
  </section>`;
}
//#endregion
//#region src/views/create-workflow.ts
function Pn(e, t, n, r = "", i = !1, a) {
	if (!e.length || new Set(e).size !== e.length) throw Error("Select at least one distinct ready package");
	if ((!a?.presetCode || a.tasksOverridden) && (!t.length || new Set(t).size !== t.length)) throw Error("Select at least one distinct task");
	let o = Cn(n), s = hn(r);
	if (!s) throw Error("Enter a workflow name containing ASCII letters or digits");
	return {
		...o,
		packages: [...e],
		...a?.presetCode ? { preset: a.presetCode } : {},
		...!a?.presetCode || a.tasksOverridden ? { tasks: [...t] } : {},
		workflow_name: s,
		...!a?.presetCode || a.cleanupOverridden ? { cleanup_on_success: i } : {}
	};
}
async function Fn(e, t, n) {
	let r = await e.createWorkflow(t);
	n?.(r);
	try {
		return {
			workflow: await e.command(r.id, "start"),
			startError: null
		};
	} catch (e) {
		return {
			workflow: r,
			startError: e instanceof Error ? e : /* @__PURE__ */ Error("Unable to start workflow")
		};
	}
}
function In(e, t, n) {
	let r = e.selectablePackages, i = r.filter((e) => t.packageIds.includes(e.id) && e.status === "ready").length, a = $t(r, e.integrations), o = r.some((t) => Zt(t, e.integrations) !== null), s = t.taskNames.map((t) => e.tasks.find((e) => e.name === t)).filter((e) => e !== void 0), c = hn(t.workflowName || e.packages.find((e) => e.id === t.packageIds[0])?.display_name || ""), l = e.presets.find((e) => e.code === t.presetCode);
	return j`<section aria-labelledby="create-title">
    <div class="section-heading"><div><p class="eyebrow">New execution</p><h2 id="create-title">Create workflow</h2></div></div>
    <section class="panel form-panel"><h3>Preset</h3>
      <label for="workflow-preset">Workflow preset</label>
      <select id="workflow-preset" name="workflow-preset" ?disabled=${t.busy || e.presetsLoading}
        @change=${(e) => n.presetChanged?.(e.currentTarget.value)}>
        <option value="" .selected=${!t.presetCode}>No preset</option>
        ${t.presetCode && !l ? j`<option value=${t.presetCode} selected>${t.presetCode} (unavailable)</option>` : null}
        ${e.presets.map((e) => j`<option value=${e.code} .selected=${e.code === t.presetCode}>${e.name} (${e.code})</option>`)}
      </select>
      ${e.presetsLoading ? j`<p role="status">Loading presets…</p>` : null}
      ${e.presetError ? j`<p role="alert">Unable to load presets: ${e.presetError}</p>
        <button type="button" @click=${() => void e.loadPresets()}>Retry presets</button>` : null}
      ${t.presetCode ? j`<p>Only explicit overrides are sent. The server resolves current preset values at creation.</p>
        <button type="button" data-reset-preset ?disabled=${t.busy || !l} @click=${n.resetPreset}>Reset to preset</button>
        ${l ? j`<details><summary>Inherited order and defaults</summary>
          <pre>${JSON.stringify({
		tasks: l.tasks,
		...l.defaults
	}, null, 2)}</pre></details>` : j`<p role="alert">Selected preset is unavailable. Choose another preset or use no preset.</p>`}` : null}
    </section>
    <section class="panel form-panel"><h3>Workflow name</h3>
      <p>Defaults to the first selected item and can be changed before creation.</p>
      <label for="workflow-name">Name</label>
      <input id="workflow-name" name="workflow_name" type="text" .value=${c}
        @input=${(e) => n.nameChanged(hn(e.currentTarget.value))}>
    </section>
    <section class="panel form-panel"><h3>Cleanup</h3>
      ${o ? j`<p>Filesystem workflows use the original source files. Cleanup deletes the selected source files.</p>` : null}
      <label class="option-row"><input name="cleanup_on_success" type="checkbox"
        .checked=${t.cleanupOnSuccess}
        @change=${(e) => n.cleanupChanged(e.currentTarget.checked)}>
        <span>Cleanup automatically after success<small>Delete source packages and the workflow working directory.</small></span>
      </label>
    </section>
    <div class="panel-grid">
      <fieldset class="panel"><legend>Packages</legend>
        <p>Select one or more package inputs. Start waits until all selected packages are ready.</p>
        <p>${i} / ${t.packageIds.length} selected packages ready.</p>
        ${r.length ? j`<div class="package-groups">${Yt(a, (e) => e.id, (r) => {
		let i = r.packages.filter((e) => t.packageIds.includes(e.id)).length;
		return j`<details class="integration-package-group" data-integration-id=${r.id}>
            <summary class="package-group-heading"><h3>${r.label}<small>${r.id}</small></h3>
              <span class="count">${r.packages.length} ${r.packages.length === 1 ? "package" : "packages"}${i ? ` · ${i} selected` : ""}</span></summary>
            ${r.packages.map((r) => {
			let i = Zt(r, e.integrations);
			return j`<label class="option-row">
                <input type="checkbox" .checked=${t.packageIds.includes(r.id)}
                  @change=${(e) => n.packageChanged(r.id, e.currentTarget.checked)}>
                <span>${r.display_name}<small>${r.id}</small>
                  <small>${r.status}${r.note ? ` · ${r.note}` : ""}</small>
                  ${i ? j`<small class="source-path">${i.file}</small><small>${i.mimeType}</small>` : null}</span>
              </label>`;
		})}
          </details>`;
	})}</div>` : j`<p>No selectable unclaimed packages are available.</p>`}
      </fieldset>
      <fieldset class="panel"><legend>Task order</legend>
        <p>Tasks run in the order shown below.</p>
        ${s.length ? j`<ol class="task-order">${s.map((e) => j`<li>
          <span>${e.name}<small>${e.description}</small></span>
          <span class="inline-actions"><button type="button" aria-label="Move ${e.name} up"
            @click=${() => n.moveTask(e.name, -1)}>↑</button>
          <button type="button" aria-label="Move ${e.name} down"
            @click=${() => n.moveTask(e.name, 1)}>↓</button>
          <button type="button" aria-label="Remove ${e.name}"
            @click=${() => n.taskChanged(e.name, !1)}>×</button></span>
        </li>`)}</ol>` : j`<p>No tasks selected.</p>`}
        <label class="option-row"><input type="checkbox" name="select-all-tasks"
          .checked=${e.tasks.length > 0 && e.tasks.every((e) => t.taskNames.includes(e.name))}
          .indeterminate=${e.tasks.some((e) => t.taskNames.includes(e.name)) && !e.tasks.every((e) => t.taskNames.includes(e.name))}
          ?disabled=${t.busy || !e.tasks.length}
          @change=${(e) => n.allTasksChanged(e.currentTarget.checked)}>
          <span>All tasks</span></label>
        ${yn(e.tasks).map((e) => j`<label class="option-row" data-task-option=${e.name}>
          <input type="checkbox" .checked=${t.taskNames.includes(e.name)}
            @change=${(t) => n.taskChanged(e.name, t.currentTarget.checked)}>
          <span>${e.name}<small>${e.description}</small></span>
        </label>`)}
      </fieldset>
    </div>
    ${Mn(t.taskJson, t.busy || !1, n.jsonChanged)}
    ${Yt(s, (e) => e.name, (e) => Nn(e, t.taskNames, t.taskJson, t.busy || !1, n.jsonChanged))}
    <section class="panel form-panel"><details><summary>Additional task data JSON</summary>
      <p>${t.presetCode ? "The forms and JSON editor contain explicit overrides; blank fields inherit preset values." : "The forms and this JSON editor update the same task data."} Add advanced or custom fields here.
        Individual tasks validate their own required fields when executed.</p>
      <label for="task-json">Task data JSON</label>
      <textarea id="task-json" rows="9" spellcheck="false" .value=${t.taskJson}
        @input=${(e) => n.jsonChanged(e.currentTarget.value)}></textarea>
      </details>
      <button class="primary-button" type="button" ?disabled=${t.busy || !1}
        @click=${n.submit}>${t.busy ? "Creating…" : "Create and start"}</button>
    </section>
  </section>`;
}
function Ln(e, t) {
	return {
		...e,
		presetCode: t?.code,
		taskNames: [...t?.tasks ?? []],
		taskJson: "{}",
		cleanupOnSuccess: t?.defaults.cleanup_on_success === !0,
		tasksOverridden: !1,
		cleanupOverridden: !1
	};
}
var Rn = Bt(class extends Vt {
	constructor() {
		super(...arguments), this.key = N;
	}
	render(e, t) {
		return this.key = e, t;
	}
	update(e, [t, n]) {
		return t !== this.key && (Gt(e), this.key = t), n;
	}
}), G = {
	cancel: "Cancel",
	back: "Go back",
	confirm: "Cancel workflow",
	confirmWithFiles: "Cancel and delete files",
	retry: "Retry file deletion",
	keep: "Downloaded files stay in place unless you select the checkbox.",
	deleteFiles: "Delete files too",
	packages: "Packages that would be deleted",
	empty: "No packages to delete.",
	unavailable: "Package preview unavailable.",
	loading: "Loading package preview…",
	permanent: "TaskFlow will permanently remove the listed packages and their source files."
}, zn = class extends z {
	static {
		this.properties = {
			busy: { type: Boolean },
			retry: { type: Boolean },
			open: { state: !0 },
			preview: { state: !0 },
			unavailable: { state: !0 },
			deleteFiles: { state: !0 }
		};
	}
	constructor() {
		super(), this.generation = 0, this.open = !1, this.preview = null, this.unavailable = !1, this.deleteFiles = !1;
	}
	createRenderRoot() {
		return this;
	}
	async show() {
		let e = ++this.generation;
		this.open = !0, this.preview = null, this.unavailable = !1, this.deleteFiles = !1, await this.updateComplete, this.querySelector("[data-cancel-back]")?.focus();
		try {
			let t = await this.load();
			e === this.generation && (this.preview = t);
		} catch {
			e === this.generation && (this.unavailable = !0);
		}
	}
	async close(e) {
		++this.generation, this.open = !1, e && (await this.updateComplete, this.querySelector("[data-cancel-open]")?.focus());
	}
	render() {
		let e = this.preview?.preview_token, t = this.preview?.packages ?? [], n = !!(e && (this.retry || this.deleteFiles)), r = this.retry ? G.retry : G.confirm;
		return j`
      <button type="button" data-cancel-open aria-expanded=${this.open}
        ?disabled=${this.busy || this.open} @click=${() => void this.show()}>
        ${this.retry ? G.retry : G.cancel}
      </button>
      ${this.open ? j`<div class="panel" role="group" aria-label=${r}>
        ${this.retry ? N : j`
          <p>${G.keep}</p>
          <label><input type="checkbox" .checked=${this.deleteFiles}
            ?disabled=${this.busy || !e || !t.length}
            @change=${(e) => {
			this.deleteFiles = e.target.checked;
		}}>
            ${G.deleteFiles}
          </label>`}
        ${t.length ? j`
          <p>${G.packages}</p>
          <ul>${t.map((e) => j`<li>${e.name || e.id}</li>`)}</ul>` : j`<p role="status">${this.unavailable ? G.unavailable : this.preview ? G.empty : G.loading}</p>`}
        ${n ? j`<p>${G.permanent}</p>` : N}
        <div class="action-row">
          <button type="button" data-cancel-back @click=${() => void this.close(!0)}>${G.back}</button>
          <button type="button" ?disabled=${this.busy || this.retry && !e} @click=${() => {
			this.close(!1), this.confirm(n ? e ?? void 0 : void 0);
		}}>${this.retry ? G.retry : n ? G.confirmWithFiles : G.confirm}</button>
        </div>
      </div>` : N}
    `;
	}
};
customElements.define("taskflow-cancel-workflow", zn);
//#endregion
//#region src/views/tmdb-input.ts
var Bn = "https://image.tmdb.org/t/p", Vn = [
	{
		value: "w92",
		label: "Small — 92×138",
		width: 92,
		height: 138
	},
	{
		value: "w154",
		label: "Medium — 154×231",
		width: 154,
		height: 231
	},
	{
		value: "w185",
		label: "Large — 185×278",
		width: 185,
		height: 278
	}
], Hn = [
	1,
	2,
	3,
	4,
	5
];
function Un(e) {
	return typeof e == "object" && !!e && !Array.isArray(e);
}
function Wn(e) {
	return typeof e == "number" && Number.isSafeInteger(e) && e > 0;
}
function K(e) {
	if (e.task_name !== "tmdb" || e.status !== "awaiting_input") return null;
	let t = e.outcome_payload?.required_input;
	if (!Un(t) || t.kind !== "tmdb.resolve_identity" || !["no_results", "multiple_results"].includes(String(t.reason)) || !["movie", "tv"].includes(String(t.media_kind)) || !Un(t.search) || typeof t.search.title != "string" || !Wn(t.search.year) || t.search.year > 9999 || !Array.isArray(t.candidates)) return null;
	let n = t.candidates;
	return n.some((e) => !Un(e) || !Wn(e.tmdb_id) || typeof e.title != "string" || !e.title.trim() || e.original_title !== void 0 && typeof e.original_title != "string" || e.overview !== void 0 && typeof e.overview != "string" || e.poster_path !== void 0 && !Xn(e.poster_path) || e.year !== void 0 && (!Wn(e.year) || e.year > 9999)) || t.reason === "no_results" && n.length !== 0 || t.reason === "multiple_results" && n.length < 2 ? null : {
		reason: t.reason,
		media_kind: t.media_kind,
		search: {
			title: t.search.title,
			year: t.search.year
		},
		candidates: n
	};
}
function Gn(e) {
	return {
		mode: e.reason === "no_results" ? "search" : "candidate",
		candidateId: "",
		title: e.search.title,
		year: String(e.search.year),
		tmdbId: "",
		showPosters: !0,
		posterSize: "w154",
		maxPosters: 5
	};
}
var Kn = class {
	constructor() {
		this.drafts = /* @__PURE__ */ new Map();
	}
	sync(e) {
		let t = new Set(e.filter((e) => K(e)).map((e) => e.id));
		for (let e of this.drafts.keys()) t.has(e) || this.drafts.delete(e);
		for (let n of e) t.has(n.id) && this.get(n);
	}
	get(e) {
		let t = K(e);
		if (!t) throw Error("TMDB recovery input is unavailable");
		let n = JSON.stringify([e.outcome_payload, e.input_payload]), r = this.drafts.get(e.id);
		if (r?.fingerprint === n) return r.draft;
		let i = Gn(t);
		return this.drafts.set(e.id, {
			fingerprint: n,
			draft: i
		}), i;
	}
	set(e, t) {
		let n = this.drafts.get(e);
		n && this.drafts.set(e, {
			...n,
			draft: t
		});
	}
	clear() {
		this.drafts.clear();
	}
};
function qn(e, t, n = 2 ** 53 - 1) {
	let r = Number(e.trim());
	if (!/^\d+$/.test(e.trim()) || !Wn(r) || r > n) throw Error(`${t} must be a positive integer${n === 9999 ? " from 1 to 9999" : ""}`);
	return r;
}
function Jn(e, t) {
	let n = K(e);
	if (!n) throw Error("TMDB recovery input is unavailable");
	let r = e.input_payload.tmdb, i = Un(r) ? { ...r } : {};
	if (t.mode === "candidate") {
		let e = n.candidates.find((e) => String(e.tmdb_id) === t.candidateId);
		if (!e) throw Error("Select a TMDB result");
		i.tmdb_id = e.tmdb_id;
	} else if (t.mode === "search") {
		if (!t.title.trim()) throw Error("Enter a search title");
		i.title = t.title.trim(), i.year = qn(t.year, "Search year", 9999), delete i.tmdb_id;
	} else if (t.mode === "id") i.tmdb_id = qn(t.tmdbId, "TMDB ID");
	else throw Error("Choose a TMDB recovery mode");
	return { tmdb: i };
}
function Yn(e, t, n, r) {
	let i = Vn.find((e) => e.value === n.posterSize) ?? Vn[1], a = /* @__PURE__ */ new Set();
	if (n.showPosters) for (let e of t.candidates) e.poster_path && a.size < n.maxPosters && a.add(e.tmdb_id);
	let o = (t, i) => j`
    <label for="tmdb-${e.id}-${t}">${i}</label>
    <input id="tmdb-${e.id}-${t}" name="tmdb-${e.id}-${t}" type="text"
      inputmode=${t === "title" ? "text" : "numeric"} .value=${n[t]}
      @input=${(e) => r({
		...n,
		[t]: e.currentTarget.value
	})}>`;
	return j`<fieldset class="tmdb-recovery" data-tmdb-recovery=${e.id}>
    <legend>Resolve TMDB identity</legend>
    <p>${t.reason === "no_results" ? "No results found. Change the title and year or enter a TMDB ID." : "Several results found. Select one, change the search, or enter a TMDB ID."}</p>
    <label for="tmdb-${e.id}-mode">Resolution method</label>
    <select id="tmdb-${e.id}-mode" name="tmdb-${e.id}-mode" .value=${n.mode}
      @change=${(e) => r({
		...n,
		mode: e.currentTarget.value
	})}>
      ${t.candidates.length ? j`<option value="candidate">Select a result</option>` : null}
      <option value="search">Search again</option><option value="id">Enter TMDB ID</option>
    </select>
    ${n.mode === "candidate" ? j`
      ${t.candidates.some((e) => e.poster_path) ? j`
        <div class="tmdb-poster-controls" data-tmdb-poster-controls>
          <label class="tmdb-poster-control tmdb-poster-control--toggle">
            <input type="checkbox" data-tmdb-show-posters .checked=${n.showPosters}
              @change=${(e) => r({
		...n,
		showPosters: e.currentTarget.checked
	})}>
            <span>Show posters</span>
          </label>
          <label class="tmdb-poster-control"><span>Size</span>
            <select data-tmdb-poster-size ?disabled=${!n.showPosters}
              @change=${(e) => r({
		...n,
		posterSize: e.currentTarget.value
	})}>
              ${Vn.map((e) => j`<option value=${e.value}
                ?selected=${e.value === n.posterSize}>${e.label}</option>`)}
            </select>
          </label>
          <label class="tmdb-poster-control"><span>Max posters</span>
            <select data-tmdb-max-posters ?disabled=${!n.showPosters}
              @change=${(e) => r({
		...n,
		maxPosters: Number(e.currentTarget.value)
	})}>
              ${Hn.map((e) => j`<option value=${String(e)}
                ?selected=${e === n.maxPosters}>${e}</option>`)}
            </select>
          </label>
        </div>` : null}
      <div class="tmdb-candidates">
      ${t.candidates.map((o) => j`<label class="option-row tmdb-candidate">
        <input type="radio" name="tmdb-${e.id}-candidate" value=${String(o.tmdb_id)}
          .checked=${n.candidateId === String(o.tmdb_id)}
          @change=${() => r({
		...n,
		candidateId: String(o.tmdb_id)
	})}>
        ${o.poster_path && a.has(o.tmdb_id) ? j`<img
          class="tmdb-candidate-poster"
          src=${`${Bn}/${i.value}${o.poster_path}`}
          alt=${`${o.title} poster`} width=${i.width} height=${i.height}
          loading="lazy" decoding="async">` : null}
        <span class="tmdb-candidate-copy">${o.title} · ${o.year ?? "Unknown year"} · <a
          href=${`https://www.themoviedb.org/${t.media_kind}/${o.tmdb_id}`}
          target="_blank" rel="noopener noreferrer">TMDB ${o.tmdb_id}</a>
          ${o.original_title ? j`<small>Original title: ${o.original_title}</small>` : null}
          ${o.overview ? j`<small>${o.overview}</small>` : null}</span>
      </label>`)}
    </div>` : n.mode === "search" ? j`${o("title", "Search title")}${o("year", "Search year")}` : o("tmdbId", "TMDB ID")}
  </fieldset>`;
}
function Xn(e) {
	return typeof e == "string" && e.startsWith("/") && !e.startsWith("//") && !/[\\?#]/.test(e);
}
//#endregion
//#region src/views/dvd-iso-input.ts
function q(e) {
	return typeof e == "object" && !!e && !Array.isArray(e);
}
function Zn(e) {
	return typeof e == "number" && Number.isSafeInteger(e) && e >= 0;
}
function J(e) {
	if (e.task_name !== "extract_dvd_iso" || e.status !== "awaiting_input") return null;
	let t = e.outcome_payload?.required_input;
	if (!q(t) || t.kind !== "extract_dvd_iso.select_titles" || ![
		"multiple_titles",
		"invalid_selection",
		"stale_selection"
	].includes(String(t.reason)) || typeof t.source != "string" || !t.source || typeof t.scan_fingerprint != "string" || !t.scan_fingerprint || t.selection_mode !== void 0 && t.selection_mode !== "per_source" || !Array.isArray(t.candidates) || t.candidates.length === 0) return null;
	let n = /* @__PURE__ */ new Set();
	for (let e of t.candidates) {
		if (!q(e) || !Zn(e.title_id) || n.has(e.title_id) || !Zn(e.duration_ms) || e.duration_ms <= 6e5 || e.name !== null && e.name !== void 0 && typeof e.name != "string" || typeof e.filename != "string" || !e.filename || e.size_bytes !== null && !Zn(e.size_bytes) || !Array.isArray(e.streams) || e.streams.some((e) => !q(e) || typeof e.kind != "string" || typeof e.codec != "string" || typeof e.language != "string")) return null;
		n.add(e.title_id);
	}
	return t;
}
var Qn = class {
	constructor() {
		this.drafts = /* @__PURE__ */ new Map();
	}
	sync(e) {
		let t = new Set(e.filter(J).map((e) => e.id));
		for (let e of this.drafts.keys()) t.has(e) || this.drafts.delete(e);
		for (let n of e) t.has(n.id) && this.get(n);
	}
	get(e) {
		let t = J(e);
		if (!t) throw Error("DVD ISO recovery input is unavailable");
		let n = JSON.stringify([
			t.source,
			t.scan_fingerprint,
			t.candidates,
			t.selection_mode
		]), r = this.drafts.get(e.id);
		if (r?.fingerprint === n) return r.draft;
		let i = {};
		return this.drafts.set(e.id, {
			fingerprint: n,
			draft: i
		}), i;
	}
	set(e, t) {
		let n = this.drafts.get(e);
		n && this.drafts.set(e, {
			...n,
			draft: t
		});
	}
	clear() {
		this.drafts.clear();
	}
};
function $n(e, t) {
	let n = J(e);
	if (!n) throw Error("DVD ISO recovery input is unavailable");
	if (n.candidates.some((e) => !["keep", "discard"].includes(t[e.title_id]))) throw Error("Decide every DVD title");
	let r = n.candidates.filter((e) => t[e.title_id] === "keep").map((e) => e.title_id);
	if (!r.length) throw Error("Keep at least one DVD title");
	let i = n.candidates.filter((e) => t[e.title_id] === "discard").map((e) => e.title_id), a = e.input_payload.extract_dvd_iso, o = q(a) ? a : {}, s = {
		scan_fingerprint: n.scan_fingerprint,
		keep_title_ids: r,
		discard_title_ids: i
	};
	return { extract_dvd_iso: {
		...o,
		...n.selection_mode === "per_source" ? { selections: {
			...q(o.selections) ? o.selections : {},
			[n.source]: s
		} } : { selection: s }
	} };
}
function er(e) {
	let t = Math.floor(e / 1e3), n = Math.floor(t / 3600), r = Math.floor(t / 60) % 60;
	return `${n ? `${n}:${String(r).padStart(2, "0")}` : r}:${String(t % 60).padStart(2, "0")}`;
}
function tr(e, t, n, r) {
	return j`<fieldset data-dvd-iso-recovery=${e.id}>
    <legend>Select DVD titles · ${e.id}</legend>
    <p>${t.source}</p>
    <p>${t.reason === "stale_selection" ? "The DVD scan changed. Review the titles again." : t.reason === "invalid_selection" ? "The previous selection is incomplete or invalid." : "Several titles are longer than ten minutes."}
      Decide which titles to keep. Each retained title produces a separate MKV with all its audio and subtitles.</p>
    ${t.candidates.map((t) => j`<fieldset>
      <legend>Title ${t.title_id} · ${t.name || "Unnamed title"}</legend>
      <p>${t.filename}</p>
      <p>Duration: ${er(t.duration_ms)} · Estimated size:
        ${t.size_bytes === null ? "Unknown" : `${(t.size_bytes / 1073741824).toFixed(2)} GiB`}</p>
      <p>${t.streams.map((e) => `${e.kind} · ${e.codec} · ${e.language}`).join("; ")}</p>
      ${["keep", "discard"].map((i) => j`<label class="option-row">
        <input type="radio" name=${`dvd-${e.id}-${t.title_id}`} value=${i}
          .checked=${n[t.title_id] === i}
          @change=${() => r({
		...n,
		[t.title_id]: i
	})}>
        <span>${i === "keep" ? "Keep" : "Discard"}</span>
      </label>`)}
    </fieldset>`)}
  </fieldset>`;
}
//#endregion
//#region src/views/dvd-iso-warnings.ts
function nr(e) {
	return typeof e == "object" && !!e && !Array.isArray(e);
}
function rr(e) {
	return typeof e == "number" && Number.isSafeInteger(e) && e >= 0;
}
function Y(e) {
	if (e.task_name !== "extract_dvd_iso" || e.status !== "awaiting_input") return null;
	let t = e.outcome_payload?.required_input;
	return !nr(t) || t.kind !== "extract_dvd_iso.review_warnings" || t.reason !== "makemkv_warnings" || typeof t.review_fingerprint != "string" || !t.review_fingerprint || typeof t.description != "string" || !t.description || !Array.isArray(t.warnings) || !t.warnings.length || t.warnings.some((e) => !nr(e) || !rr(e.code) || typeof e.source != "string" || !e.source || !["scan", "extract"].includes(String(e.phase)) || e.title_id !== null && !rr(e.title_id) || typeof e.message != "string" || !e.message || typeof e.description != "string" || !e.description) ? null : t;
}
var ir = class {
	constructor() {
		this.drafts = /* @__PURE__ */ new Map();
	}
	sync(e) {
		let t = new Set(e.filter(Y).map((e) => e.id));
		for (let e of this.drafts.keys()) t.has(e) || this.drafts.delete(e);
		for (let n of e) t.has(n.id) && this.get(n);
	}
	get(e) {
		let t = Y(e);
		if (!t) throw Error("DVD ISO warning review is unavailable");
		let n = JSON.stringify(t), r = this.drafts.get(e.id);
		return r?.fingerprint === n ? r.decision : (this.drafts.set(e.id, {
			fingerprint: n,
			decision: null
		}), null);
	}
	set(e, t) {
		let n = this.drafts.get(e);
		n && this.drafts.set(e, {
			...n,
			decision: t
		});
	}
	clear() {
		this.drafts.clear();
	}
};
function ar(e, t) {
	let n = Y(e);
	if (!n) throw Error("DVD ISO warning review is unavailable");
	if (t !== "succeed" && t !== "fail") throw Error("Choose success or failure for the MakeMKV warnings");
	let r = e.input_payload.extract_dvd_iso;
	return { extract_dvd_iso: {
		...nr(r) ? r : {},
		warning_review: {
			fingerprint: n.review_fingerprint,
			decision: t
		}
	} };
}
function or(e, t, n, r) {
	return j`<fieldset data-dvd-warning-review=${e.id}>
    <legend>Review MakeMKV warnings · ${e.id}</legend>
    <p>Extraction has completed. Review the warnings and choose whether this task succeeds or fails.</p>
    ${t.warnings.map((e) => j`<fieldset>
      <legend>MakeMKV ${e.code} · ${e.phase}${e.title_id === null ? "" : ` · Title ${e.title_id}`}</legend>
      <p>${e.source}</p>
      <p>${e.message}</p>
      <pre>${e.description}</pre>
    </fieldset>`)}
    ${["succeed", "fail"].map((t) => j`<label class="option-row">
      <input type="radio" name=${`dvd-warning-${e.id}`} value=${t}
        .checked=${n === t} @change=${() => r(t)}>
      <span>${t === "succeed" ? "Complete successfully" : "Fail task"}</span>
    </label>`)}
  </fieldset>`;
}
//#endregion
//#region src/views/intro-skip-review.ts
function sr(e) {
	return typeof e == "object" && !!e && !Array.isArray(e);
}
function cr(e) {
	return typeof e == "number" && Number.isSafeInteger(e) && e >= 0;
}
function X(e) {
	if (e.task_name !== "intro-skip" || e.status !== "awaiting_input") return null;
	let t = e.outcome_payload?.required_input;
	return !sr(t) || t.kind !== "intro-skip.review_missing" || typeof t.cache_token != "string" || !t.cache_token || !sr(t.summary) || !cr(t.summary.total) || !cr(t.summary.ok) || !cr(t.summary.missing) || !cr(t.summary.accepted) || !Array.isArray(t.files) || !t.files.length || t.files.some((e) => !sr(e) || typeof e.path != "string" || typeof e.label != "string" || ![
		"ok",
		"missing",
		"accepted"
	].includes(String(e.status))) || !Array.isArray(t.settings) || t.settings.length !== 63 || t.settings.some((e) => !sr(e) || typeof e.key != "string" || typeof e.label != "string" || typeof e.category != "string" || !["smart", "advanced"].includes(String(e.view)) || ![
		"boolean",
		"integer",
		"number",
		"string"
	].includes(String(e.type)) || typeof e.description != "string" || typeof e.use_case != "string") ? null : t;
}
var lr = class {
	constructor() {
		this.drafts = /* @__PURE__ */ new Map();
	}
	sync(e) {
		let t = new Set(e.filter(X).map((e) => e.id));
		for (let e of this.drafts.keys()) t.has(e) || this.drafts.delete(e);
		for (let n of e) t.has(n.id) && this.get(n);
	}
	get(e) {
		let t = X(e);
		if (!t) throw Error("Intro Skip review is unavailable");
		let n = JSON.stringify(t), r = this.drafts.get(e.id);
		if (r?.fingerprint === n) return r.draft;
		let i = {
			action: "retry",
			selected: new Set(t.files.filter((e) => e.status === "missing").map((e) => e.path)),
			values: Object.fromEntries(t.settings.map((e) => [e.key, e.inherited]))
		};
		return this.drafts.set(e.id, {
			fingerprint: n,
			draft: i
		}), i;
	}
	update(e, t) {
		let n = this.get(e), r = this.drafts.get(e.id);
		this.drafts.set(e.id, {
			...r,
			draft: {
				...n,
				...t
			}
		});
	}
	clear() {
		this.drafts.clear();
	}
};
function ur(e, t, n) {
	if (!n.selected.size) throw Error("Select at least one missing episode");
	let r = new Set(t.files.filter((e) => e.status === "missing").map((e) => e.path));
	if ([...n.selected].some((e) => !r.has(e))) throw Error("Only missing episodes can be selected");
	let i = {};
	if (n.action === "retry") for (let e of t.settings) n.values[e.key] !== e.inherited && (i[e.key] = n.values[e.key]);
	let a = e.input_payload["intro-skip"];
	return { "intro-skip": {
		...sr(a) ? a : {},
		review: {
			cache_token: t.cache_token,
			action: n.action,
			selected_paths: [...n.selected],
			engine_overrides: i
		}
	} };
}
function dr(e, t, n, r) {
	let i = (e) => [...new Set(t.settings.filter((t) => t.view === e).map((e) => e.category))], a = (e) => j`${i(e).map((i) => j`
    <fieldset class="intro-skip-setting-group"><legend>${i}</legend>
      <div class="task-fields">${t.settings.filter((t) => t.view === e && t.category === i).map((e) => fr(e, n.values[e.key], (t) => r({ values: {
		...n.values,
		[e.key]: t
	} })))}</div>
    </fieldset>`)}`;
	return j`<fieldset class="intro-skip-review" data-intro-skip-review=${e.id}>
    <legend>Review Intro Skip results · ${e.id}</legend>
    <p>${t.summary.ok}/${t.summary.total} intros found · ${t.summary.missing} require review</p>
    <div class="intro-skip-file-list">${t.files.map((e) => j`<label class="option-row">
      <input type="checkbox" .checked=${n.selected.has(e.path)} ?disabled=${e.status !== "missing"}
        @change=${(t) => {
		let i = new Set(n.selected);
		t.currentTarget.checked ? i.add(e.path) : i.delete(e.path), r({ selected: i });
	}}>
      <span><strong>${e.label}</strong><small>${e.status.toUpperCase()} · ${pr(e)}</small></span>
    </label>`)}</div>
    <label>Action<select .value=${n.action}
      @change=${(e) => r({ action: e.currentTarget.value })}>
      <option value="retry">Repeat again</option>
      <option value="accept">Accept selected without intro</option>
    </select></label>
    <details><summary>Smart settings · 15</summary>${a("smart")}</details>
    <details><summary>Advanced settings · 48</summary>${a("advanced")}</details>
  </fieldset>`;
}
function fr(e, t, n) {
	let r = e.type === "boolean" ? j`<input type="checkbox" .checked=${!!t}
        @change=${(e) => n(e.currentTarget.checked)}>` : j`<input type=${e.type === "string" ? "text" : "number"}
        step=${e.type === "number" ? "any" : "1"} .value=${String(t)}
        @change=${(t) => {
		let r = t.currentTarget.value;
		n(e.type === "string" ? r : Number(r));
	}}>`;
	return j`<label class="task-field"><span>${e.label}</span>${r}
    <small>${e.description}<br>${e.use_case}</small></label>`;
}
function pr(e) {
	return `${e.introduction ? `Intro ${mr(e.introduction.start_ms)}–${mr(e.introduction.end_ms)}` : "Intro missing"} · ${e.credits_start_ms === null ? "Credits missing" : `Credits ${mr(e.credits_start_ms)}`}`;
}
function mr(e) {
	let t = Math.floor(e / 1e3);
	return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
}
//#endregion
//#region src/views/resume-json-placeholders.ts
var hr = "REPLACE_WITH_movie_OR_tv", gr = "REPLACE_WITH_ARCHIVE_PASSWORD";
function Z(e) {
	return typeof e == "object" && !!e && !Array.isArray(e);
}
function _r(e) {
	if (e.status !== "awaiting_input") return !1;
	let t = e.outcome_payload;
	return !Z(t) || t.status !== "failed" || !Z(t.error) || typeof t.error.code != "string" || !t.error.code.endsWith(".invalid_input") ? !1 : [t.note, t.details].some((e) => typeof e == "string" && e.includes("media_kind must be movie or tv"));
}
function vr(e) {
	if (e.task_name !== "unrar" || e.status !== "awaiting_input") return !1;
	let t = e.outcome_payload?.required_input;
	return !Z(t) || !Z(t.unrar) || !Z(t.unrar.password) ? !1 : t.unrar.password.type === "string" && t.unrar.password.required === !0;
}
function yr(e) {
	return e.some(_r) ? JSON.stringify({ media_kind: hr }, null, 2) : "{}";
}
function br(e) {
	return vr(e) ? JSON.stringify({ unrar: { password: gr } }, null, 2) : "";
}
function xr(e) {
	return e === "REPLACE_WITH_movie_OR_tv" || e === "REPLACE_WITH_ARCHIVE_PASSWORD" ? !0 : Array.isArray(e) ? e.some(xr) : Z(e) && Object.values(e).some(xr);
}
//#endregion
//#region src/views/workflow-actions.ts
function Sr(e, t = !1, n = null, r = null) {
	return e === "created" || e === "warning" ? ["start", "cancel"] : e === "waiting_packages" ? ["cancel"] : e === "queued" ? r === "start" || r === "resume" ? ["cancel"] : [] : e === "running" ? ["pause", "stop"] : e === "awaiting_input" ? [
		"pause",
		"stop",
		"resume"
	] : e === "paused" ? ["stop", "resume"] : e === "stopped" ? ["resume", "abandon"] : t && e === "succeeded" ? n === null ? ["release-packages", "purge"] : n === "running" || n === "completed" ? [] : ["purge"] : t && e === "failed" ? ["release-packages"] : [];
}
function Cr(e, t) {
	let n;
	try {
		n = JSON.parse(e.trim() || "{}");
	} catch {
		throw Error(`${t} must be valid JSON`);
	}
	if (typeof n != "object" || !n || Array.isArray(n)) throw Error(`${t} must be a JSON object`);
	return n;
}
function wr(e, t, n) {
	let r = Cr(t, "Runtime patch");
	for (let e of [
		"packages",
		"tasks",
		"workflow_input",
		"artifacts",
		"results"
	]) if (e in r) throw Error(`Runtime patch cannot override ${e}`);
	let i = e.filter((e) => e.status === "awaiting_input").filter((e) => (n[e.id] || "").trim()).map((e) => ({
		task_run_id: e.id,
		input: Cr(n[e.id], `Input for ${e.id}`)
	}));
	if (xr(r) || i.some((e) => xr(e.input))) throw Error("Replace all resume JSON placeholders");
	return {
		runtime_patch: r,
		task_inputs: i
	};
}
function Tr(e, t, n, r, i, a = !1, o = {
	state: new Kn(),
	changed: () => {}
}, s) {
	let c = typeof e.cleanup?.status == "string" ? e.cleanup.status : null, l = Sr(e.status, a, c, e.queued_operation), u = e.status === "cancelled" && e.cleanup?.origin === "cancel" && c === "failed", d = s && (u || l.includes("cancel") && e.queued_operation !== "resume"), f = l.filter((e) => e !== "resume" && !(e === "cancel" && d)), p = t.filter((e) => e.status === "awaiting_input");
	o.state.sync(p);
	let m = o.dvdState ??= new Qn();
	m.sync(p);
	let h = o.warningState ??= new ir();
	h.sync(p);
	let g = o.introSkipState ??= new lr();
	return g.sync(p), j`<section class="panel form-panel" aria-label="Workflow actions">
    <h3>Actions</h3>
    ${l.length || d ? j`<div class="action-row">${f.map((e) => j`
      <button type="button" @click=${() => {
		(e !== "abandon" || window.confirm("Abandon this workflow? It will fail and release all associated packages. This cannot be undone.")) && (e !== "release-packages" || window.confirm("Release this workflow’s packages? Ready packages can then be selected for another workflow. This cannot be undone.")) && (e !== "purge" || window.confirm("Purge this workflow? Source packages, source files, and the workflow working directory will be deleted. This cannot be undone.")) && n(e);
	}}>
        ${e === "abandon" ? "Abandon workflow" : e === "release-packages" ? "Release packages" : e === "purge" ? "Purge workflow" : e[0].toUpperCase() + e.slice(1)}
      </button>`)}
      ${d && Rn(`${e.id}:${u}`, j`
        <taskflow-cancel-workflow .load=${s.load} .confirm=${s.confirm}
          .retry=${u} .busy=${o.busy ?? !1}></taskflow-cancel-workflow>`)}
    </div>` : j`<p>No actions available for this status.</p>`}
    ${e.status === "awaiting_input" ? j`<form @submit=${(e) => {
		e.preventDefault();
		let t = e.currentTarget, n = t.elements.namedItem("runtime_patch"), a = {};
		if (!o.busy) try {
			for (let e of p) a[e.id] = Y(e) ? JSON.stringify(ar(e, h.get(e))) : J(e) ? JSON.stringify($n(e, m.get(e))) : X(e) ? JSON.stringify(ur(e, X(e), g.get(e))) : K(e) ? JSON.stringify(Jn(e, o.state.get(e))) : t.elements.namedItem(`task_${e.id}`).value;
			r(wr(p, n.value, a));
		} catch (e) {
			i?.(e instanceof Error ? e.message : "Invalid resume input");
		}
	}}>
      <h4>Resume blocked task runs</h4>
      ${p.map((e) => {
		let t = Y(e);
		if (t) return or(e, t, h.get(e), (t) => {
			h.set(e.id, t), o.changed();
		});
		let n = J(e);
		if (n) return tr(e, n, m.get(e), (t) => {
			m.set(e.id, t), o.changed();
		});
		let r = X(e);
		if (r) return dr(e, r, g.get(e), (t) => {
			g.update(e, t), o.changed();
		});
		let i = K(e);
		return i ? Yn(e, i, o.state.get(e), (t) => {
			o.state.set(e.id, t), o.changed();
		}) : null;
	})}
      <details><summary>Advanced resume JSON</summary>
      <label for="runtime_patch">Workflow runtime patch JSON</label>
      <textarea id="runtime_patch" name="runtime_patch" rows="4" spellcheck="false"
        >${yr(p)}</textarea>
      ${p.filter((e) => !K(e) && !J(e) && !Y(e) && !X(e)).map((e) => j`<label for="task_${e.id}">Input patch for ${e.task_name} · ${e.id}</label>
        <textarea id="task_${e.id}" name="task_${e.id}" rows="4" spellcheck="false"
          placeholder="Optional JSON object">${br(e)}</textarea>`)}
      </details>
      <button class="primary-button" type="submit" ?disabled=${o.busy || !1}>Resume</button>
    </form>` : l.includes("resume") ? j`<button type="button"
      @click=${() => r({
		runtime_patch: {},
		task_inputs: []
	})}>Resume</button>` : null}
  </section>`;
}
//#endregion
//#region src/views/presets.ts
var Er = () => ({
	code: "",
	name: "",
	tasks: [],
	defaultsJson: "{}"
}), Dr = class {
	constructor() {
		this.draft = Er(), this.editingCode = null, this.open = !1, this.busy = !1, this.error = "", this.notice = "", this.deletingCode = null;
	}
	edit(e) {
		this.editingCode = e?.code ?? null, this.draft = e ? {
			code: e.code,
			name: e.name,
			tasks: [...e.tasks],
			defaultsJson: JSON.stringify(e.defaults, null, 2)
		} : Er(), this.error = "", this.notice = "", this.open = !0;
	}
	duplicate(e) {
		this.edit(e), this.editingCode = null, this.draft.code = "";
	}
	async save(e, t) {
		if (!this.busy) {
			this.error = "", this.notice = "", this.busy = !0, t();
			try {
				let t;
				try {
					t = JSON.parse(this.draft.defaultsJson);
				} catch {
					throw Error("Defaults must be valid JSON");
				}
				if (!t || typeof t != "object" || Array.isArray(t)) throw Error("Defaults must be a JSON object");
				let n = {
					code: this.draft.code,
					name: this.draft.name,
					tasks: [...this.draft.tasks],
					defaults: t
				};
				if (this.editingCode) {
					let { code: t, ...r } = n;
					await e.api.updatePreset(this.editingCode, r);
				} else await e.api.createPreset(n);
				this.open = !1, this.notice = "Preset saved", await e.reloadPresets();
			} catch (e) {
				this.error = e instanceof Error ? e.message : "Unable to save preset";
			} finally {
				this.busy = !1, t();
			}
		}
	}
	async delete(e, t) {
		if (this.busy || !this.deletingCode) return;
		let n = this.deletingCode;
		this.busy = !0, this.error = "", t();
		try {
			await e.api.deletePreset(n), this.deletingCode = null, this.editingCode === n && (this.open = !1), this.notice = "Preset deleted", await e.reloadPresets();
		} catch (e) {
			this.error = e instanceof Error ? e.message : "Unable to delete preset";
		} finally {
			this.busy = !1, t();
		}
	}
};
function Or(e, t, n) {
	let r = (e) => {
		e(), n();
	}, i = (e) => r(() => {
		t.draft.defaultsJson = e, t.error = "";
	}), a = t.draft.tasks.flatMap((t) => {
		let n = e.tasks.find((e) => e.name === t);
		return n ? [n] : [];
	}), o = (e, n) => r(() => {
		let r = e + n;
		if (r < 0 || r >= t.draft.tasks.length) return;
		let i = [...t.draft.tasks];
		[i[e], i[r]] = [i[r], i[e]], t.draft.tasks = i;
	});
	return j`<section aria-labelledby="presets-title">
    <div class="section-heading"><div><p class="eyebrow">Reusable configuration</p><h2 id="presets-title">Presets</h2></div>
      <button class="primary-button" type="button" data-new-preset ?disabled=${t.busy}
        @click=${() => r(() => t.edit())}>New preset</button></div>
    ${e.presetsLoading ? j`<p role="status">Loading presets…</p>` : null}
    ${e.presetError ? j`<p role="alert">Unable to load presets: ${e.presetError}</p>
      <button type="button" @click=${() => void e.loadPresets()}>Retry presets</button>` : null}
    ${t.error ? j`<p role="alert">${t.error}</p>` : null}
    ${t.notice ? j`<p role="status">${t.notice}</p>` : null}
    <section class="panel"><h3>Saved presets</h3>
      ${e.presets.length ? j`<ul class="preset-list">${e.presets.map((e) => j`<li>
        <strong>${e.name}</strong> <small>${e.code}</small>
        <p>${e.tasks.join(" → ")}</p>
        <div class="action-row">
          <button type="button" data-edit-preset=${e.code} ?disabled=${t.busy}
            @click=${() => r(() => t.edit(e))}>Edit ${e.name}</button>
          <button type="button" data-duplicate-preset=${e.code} ?disabled=${t.busy}
            @click=${() => r(() => t.duplicate(e))}>Duplicate ${e.name}</button>
          <button type="button" data-delete-preset=${e.code} ?disabled=${t.busy}
            @click=${() => r(() => {
		t.deletingCode = e.code, t.error = "";
	})}>Delete ${e.name}</button>
        </div>
      </li>`)}</ul>` : j`<p>No presets saved.</p>`}
    </section>
    ${t.deletingCode ? j`<section class="panel" role="alertdialog" aria-label="Confirm preset deletion">
      <p>Delete preset ${t.deletingCode}? Already-created workflows keep their saved configuration.</p>
      <button type="button" data-confirm-delete ?disabled=${t.busy} @click=${() => void t.delete(e, n)}>Confirm deletion</button>
      <button type="button" ?disabled=${t.busy} @click=${() => r(() => {
		t.deletingCode = null;
	})}>Cancel deletion</button>
    </section>` : null}
    ${t.open ? j`<section class="panel form-panel"><h3>${t.editingCode ? "Edit preset" : "New preset"}</h3>
      <fieldset ?disabled=${t.busy}>
        <label for="preset-code">Code</label>
        <input id="preset-code" name="preset-code" .value=${t.draft.code} ?disabled=${!!t.editingCode}
          @input=${(e) => {
		t.draft.code = e.currentTarget.value;
	}}>
        <p>Use a stable lowercase slug. The code cannot change after creation.</p>
        <label for="preset-name">Name</label>
        <input id="preset-name" name="preset-name" .value=${t.draft.name}
          @input=${(e) => {
		t.draft.name = e.currentTarget.value;
	}}>
        <h4>Task order</h4><p>Tasks run in this exact order. Select tasks to append them.</p>
        <ol class="task-order">${t.draft.tasks.map((e, n) => j`<li><span>${e}</span><span class="inline-actions">
          <button type="button" aria-label=${`Move ${e} up`} ?disabled=${n === 0} @click=${() => o(n, -1)}>↑</button>
          <button type="button" aria-label=${`Move ${e} down`} ?disabled=${n === t.draft.tasks.length - 1} @click=${() => o(n, 1)}>↓</button>
          <button type="button" aria-label=${`Remove ${e}`} @click=${() => r(() => {
		t.draft.tasks = t.draft.tasks.filter((t) => t !== e);
	})}>×</button>
        </span></li>`)}</ol>
        ${yn(e.tasks).map((e) => j`<label class="option-row"><input type="checkbox" data-preset-task=${e.name}
          .checked=${t.draft.tasks.includes(e.name)} @change=${(n) => r(() => {
		t.draft.tasks = n.currentTarget.checked ? [...t.draft.tasks, e.name] : t.draft.tasks.filter((t) => t !== e.name);
	})}><span>${e.name}<small>${e.description}</small></span></label>`)}
        ${Mn(t.draft.defaultsJson, t.busy, i, "preset")}
        ${Yt(a, (e) => e.name, (e) => Nn(e, t.draft.tasks, t.draft.defaultsJson, t.busy, i, "preset"))}
        <details><summary>Advanced defaults JSON</summary>
          <p>The forms and this editor update the same defaults. Add custom fields here.</p>
          <label for="preset-defaults">Defaults JSON</label>
          <textarea id="preset-defaults" name="preset-defaults" rows="12" spellcheck="false" .value=${t.draft.defaultsJson}
            @input=${(e) => i(e.currentTarget.value)}></textarea>
        </details>
        <button type="button" data-save-preset @click=${() => void t.save(e, n)}>${t.busy ? "Saving…" : "Save preset"}</button>
        <button type="button" @click=${() => r(() => {
		t.open = !1, t.error = "";
	})}>Cancel edit</button>
      </fieldset>
    </section>` : null}
  </section>`;
}
//#endregion
//#region src/views/theme-selector.ts
function kr(e, t) {
	return j`<label class="theme-selector">
    <span>Theme</span>
    <select data-theme-selector aria-label="Theme" .value=${e}
      @change=${(e) => t(e.currentTarget.value)}>
      ${At.map((e) => j`
        <option value=${e.value}>${e.label}</option>
      `)}
    </select>
  </label>`;
}
//#endregion
//#region \0@oxc-project+runtime@0.151.0/helpers/esm/decorate.js
function Q(e, t, n, r) {
	var i = arguments.length, a = i < 3 ? t : r === null ? r = Object.getOwnPropertyDescriptor(t, n) : r, o;
	if (typeof Reflect == "object" && typeof Reflect.decorate == "function") a = Reflect.decorate(e, t, n, r);
	else for (var s = e.length - 1; s >= 0; s--) (o = e[s]) && (a = (i < 3 ? o(a) : i > 3 ? o(t, n, a) : o(t, n)) || a);
	return i > 3 && a && Object.defineProperty(t, n, a), a;
}
//#endregion
//#region src/taskflow-ui.ts
var $ = class extends z {
	constructor(...e) {
		super(...e), this.view = "dashboard", this.theme = Nt(), this.workflowId = "", this.tokens = new bt(xt("taskflow-access-token")), this.configuration = {}, this.store = null, this.live = null, this.loadGeneration = 0, this.createState = {
			packageIds: [],
			taskNames: [],
			taskJson: "{}",
			workflowName: "",
			cleanupOnSuccess: !1
		}, this.manuallyOrderedTasks = !1, this.presetEditor = new Dr(), this.tmdbRecovery = new Kn(), this.dvdIsoRecovery = new Qn(), this.dvdWarningReview = new ir(), this.introSkipReview = new lr(), this.needsToken = !1, this.message = "", this.busy = !1, this.showUnavailable = !1;
	}
	static {
		this.styles = [Dt, Ot];
	}
	configure(e) {
		this.tokens.configure(e), this.configuration = { ...e }, e.theme && (this.theme = e.theme), this.needsToken = !1, this.requestUpdate(), this.hasUpdated && this.load();
	}
	get api() {
		return new mt(this.configuration.apiUrl || xt("taskflow-api-url") || window.location.origin, this.tokens);
	}
	willUpdate(e) {
		if ((e.has("view") || e.has("workflowId")) && (this.tmdbRecovery.clear(), this.dvdIsoRecovery.clear(), this.dvdWarningReview.clear(), this.introSkipReview.clear()), e.has("view") && (this.view === "create" || this.view === "presets") && this.store?.loadPresets(), this.store && !this.store.loading) {
			let e = new Set(this.store.selectablePackages.map((e) => e.id));
			this.createState.packageIds = this.createState.packageIds.filter((t) => e.has(t));
		}
	}
	async firstUpdated() {
		await this.load();
	}
	updated() {
		Ct(this.renderRoot);
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this.loadGeneration += 1, this.live?.close();
	}
	async load() {
		let e = ++this.loadGeneration;
		try {
			this.live?.close();
			let t = this.api, n = new Tt(t);
			if (n.onChange = () => this.requestUpdate(), await n.resync(), e !== this.loadGeneration || (this.store = n, (this.view === "create" || this.view === "presets") && n.loadPresets(), this.resetCreateState(), this.live = new St(t, n, t.baseUrl), this.live.onStateChange = () => this.requestUpdate(), await this.live.connect(), e !== this.loadGeneration)) return;
			this.needsToken = !1, this.message = "Connected";
		} catch (t) {
			if (e !== this.loadGeneration) return;
			t instanceof pt && t.status === 401 ? (this.needsToken = !0, this.message = "Enter an access token") : this.message = t instanceof Error ? t.message : "Unable to connect";
		}
	}
	async submitToken(e) {
		e.preventDefault();
		let t = e.currentTarget.elements.namedItem("access-token");
		this.tokens.setManualToken(t.value), t.value = "", await this.load();
	}
	disconnect() {
		this.loadGeneration += 1, this.live?.close(), this.live = null, this.store = null, this.tokens.clearManualToken(), this.needsToken = !0, this.message = "Enter an access token", this.requestUpdate();
	}
	showWorkflow(e) {
		this.workflowId = e, this.view = "workflow";
	}
	async showIntegration(e) {
		if (this.store) try {
			await this.store.loadIntegrationDetail(e), this.view = "integrations";
		} catch (e) {
			this.message = e instanceof Error ? e.message : "Integration unavailable";
		}
	}
	changePackage(e, t) {
		this.createState.packageIds = t ? [...this.createState.packageIds, e] : this.createState.packageIds.filter((t) => t !== e), this.requestUpdate();
	}
	changeTheme(e) {
		this.theme = e, Pt(e);
	}
	changePreset(e) {
		let t = this.store?.presets.find((t) => t.code === e);
		if (e && !t) return;
		let n = this.createState;
		t ? this.createState = Ln(n, t) : (this.resetCreateState(), this.createState.packageIds = n.packageIds, this.createState.workflowName = n.workflowName), this.manuallyOrderedTasks = !!t, this.requestUpdate();
	}
	changeTask(e, t) {
		if (this.createState.tasksOverridden = !0, this.createState.presetCode) {
			this.createState.taskNames = t ? [.../* @__PURE__ */ new Set([...this.createState.taskNames, e])] : this.createState.taskNames.filter((t) => t !== e), this.requestUpdate();
			return;
		}
		this.createState.taskNames = bn(this.createState.taskNames, e, t, this.manuallyOrderedTasks), this.createState.taskNames.length || (this.manuallyOrderedTasks = !1), this.requestUpdate();
	}
	moveTask(e, t) {
		let n = [...this.createState.taskNames], r = n.indexOf(e), i = r + t;
		r < 0 || i < 0 || i >= n.length || ([n[r], n[i]] = [n[i], n[r]], this.manuallyOrderedTasks = !0, this.createState.tasksOverridden = !0, this.createState.taskNames = n, this.requestUpdate());
	}
	recordWorkflow(e) {
		this.store?.applyEvent({
			type: "workflow.updated",
			data: e
		});
	}
	resetCreateState() {
		this.createState = {
			packageIds: [],
			taskNames: Sn([], (this.store?.tasks ?? []).filter((e) => e.name !== "extract_dvd_iso"), !0, !1),
			taskJson: "{}",
			workflowName: "",
			cleanupOnSuccess: !1
		}, this.manuallyOrderedTasks = !1;
	}
	async submitWorkflow() {
		if (this.store && !this.busy) try {
			let e = Pn(this.createState.packageIds, this.createState.taskNames, this.createState.taskJson, this.createState.workflowName.trim() || this.store.packages.find((e) => e.id === this.createState.packageIds[0])?.display_name || this.createState.packageIds[0], this.createState.cleanupOnSuccess, this.createState);
			this.busy = !0, this.message = "";
			let t = await Fn(this.store.api, e, (e) => {
				this.recordWorkflow(e), this.resetCreateState(), this.showWorkflow(e.id);
			});
			this.recordWorkflow(t.workflow), this.message = t.startError ? `Workflow ${B(t.workflow)} (${t.workflow.id}) was created but could not start: ${t.startError.message}` : `Workflow ${B(t.workflow)} (${t.workflow.id}) started`, await this.store.resync();
		} catch (e) {
			this.message = e instanceof Error ? e.message : "Unable to create workflow";
		} finally {
			this.busy = !1;
		}
	}
	async commandWorkflow(e, t) {
		if (this.store && !this.busy) {
			this.busy = !0;
			try {
				this.recordWorkflow(await (t ? this.store.api.cancelWithFiles(this.workflowId, t) : this.store.api.command(this.workflowId, e))), this.message = "", await this.store.resync();
			} catch (e) {
				this.message = e instanceof Error ? e.message : "Workflow command failed";
			} finally {
				this.busy = !1;
			}
		}
	}
	async resumeWorkflow(e) {
		if (this.store && !this.busy) {
			this.busy = !0;
			try {
				this.recordWorkflow(await this.store.api.resume(this.workflowId, e)), this.tmdbRecovery.clear(), this.dvdIsoRecovery.clear(), this.dvdWarningReview.clear(), this.introSkipReview.clear(), this.message = "", await this.store.resync();
			} catch (e) {
				this.message = e instanceof Error ? e.message : "Unable to resume workflow";
			} finally {
				this.busy = !1;
			}
		}
	}
	async refreshIntegration(e) {
		if (this.store && !this.busy) {
			this.busy = !0;
			try {
				await this.store.api.refreshIntegration(e), this.message = "Reconciliation requested";
			} catch (e) {
				this.message = e instanceof Error ? e.message : "Unable to request reconciliation";
			} finally {
				this.busy = !1;
			}
		}
	}
	renderContent() {
		if (!this.store) return j`<p role="status">Loading current state…</p>`;
		if (this.view === "presets") return Or(this.store, this.presetEditor, () => this.requestUpdate());
		if (this.view === "create") return In(this.store, {
			...this.createState,
			busy: this.busy
		}, {
			packageChanged: (e, t) => this.changePackage(e, t),
			taskChanged: (e, t) => this.changeTask(e, t),
			presetChanged: (e) => this.changePreset(e),
			resetPreset: () => this.changePreset(this.createState.presetCode || ""),
			allTasksChanged: (e) => {
				this.createState.tasksOverridden = !0, this.createState.taskNames = this.createState.presetCode ? e ? [.../* @__PURE__ */ new Set([...this.createState.taskNames, ...this.store.tasks.map((e) => e.name)])] : [] : Sn(this.createState.taskNames, this.store.tasks, e, this.manuallyOrderedTasks), e || (this.manuallyOrderedTasks = !1), this.requestUpdate();
			},
			moveTask: (e, t) => this.moveTask(e, t),
			jsonChanged: (e) => {
				this.createState.taskJson = e, this.requestUpdate();
			},
			nameChanged: (e) => {
				this.createState.workflowName = e, this.requestUpdate();
			},
			cleanupChanged: (e) => {
				this.createState.cleanupOnSuccess = e, this.createState.cleanupOverridden = !0, this.requestUpdate();
			},
			submit: () => void this.submitWorkflow()
		});
		if (this.view === "packages") return nn(this.store, (e) => void this.showIntegration(e), this.showUnavailable);
		if (this.view === "integrations") return rn(this.store, (e) => void this.refreshIntegration(e), this.busy);
		if (this.view === "workflows") return an(this.store, (e) => this.showWorkflow(e), this.showUnavailable);
		if (this.view === "workflow") {
			let e = this.store.workflows.find((e) => e.id === this.workflowId);
			return j`${mn(this.store, this.workflowId)}
        ${e ? Tr(e, this.store.taskRuns.filter((t) => t.workflow_id === e.id), (e) => void this.commandWorkflow(e), (e) => void this.resumeWorkflow(e), (e) => {
				this.message = e;
			}, this.store.packages.some((t) => t.workflow_id === e.id), {
				state: this.tmdbRecovery,
				dvdState: this.dvdIsoRecovery,
				warningState: this.dvdWarningReview,
				introSkipState: this.introSkipReview,
				changed: () => this.requestUpdate(),
				busy: this.busy
			}, {
				load: () => this.store.api.cancelPreview(e.id),
				confirm: (e) => void this.commandWorkflow("cancel", e)
			}) : null}`;
		}
		return Rt(this.store, (e) => this.showWorkflow(e));
	}
	render() {
		return j`<div class="app-shell"><header class="topbar">
      <div class="brand"><span class="brand-mark" aria-hidden="true">T</span><div>
        <strong>TaskFlow</strong><small>Operator console</small>
      </div></div>
      <div class="topbar-controls">
        ${kr(this.theme, (e) => this.changeTheme(e))}
        ${this.tokens.hasManualToken ? j`<button class="token-clear" type="button"
          @click=${() => this.disconnect()}>Disconnect</button>` : null}
        <div class="connection" role="status"><span class="connection-dot"></span>
          ${this.live?.connectionState || "disconnected"}
        </div>
      </div>
    </header><div class="layout">
      ${this.store && !this.needsToken ? j`<nav aria-label="Main navigation" class="sidebar">
        ${[
			"dashboard",
			"packages",
			"integrations",
			"workflows",
			"presets",
			"create"
		].map((e) => j`
          <button type="button" aria-current=${this.view === e ? "page" : "false"}
            @click=${() => {
			this.view = e;
		}}>${e[0].toUpperCase() + e.slice(1)}</button>
        `)}
        ${this.view === "workflow" ? j`<button type="button" aria-current="page">Workflow detail</button>` : null}
        <label class="option-row"><input type="checkbox" .checked=${this.showUnavailable}
          @change=${(e) => {
			this.showUnavailable = e.currentTarget.checked;
		}}><span>Show unavailable</span></label>
      </nav>` : null}
      <main>
      ${this.message && this.message !== "Connected" ? j`<p role="status">${this.message}</p>` : null}
      ${this.needsToken ? j`
        <section class="auth-panel"><h1>Connect to TaskFlow</h1>
        <p>Enter an access token to load current workflow state.</p>
        <form @submit=${this.submitToken}>
          <label for="access-token">Access token</label>
          <input id="access-token" name="access-token" type="password" required autocomplete="off">
          <button type="submit">Connect</button>
        </form></section>
      ` : this.renderContent()}
      </main></div></div>`;
	}
};
Q([dt({ reflect: !0 })], $.prototype, "view", void 0), Q([dt({ reflect: !0 })], $.prototype, "theme", void 0), Q([dt({ attribute: "workflow-id" })], $.prototype, "workflowId", void 0), Q([ft()], $.prototype, "needsToken", void 0), Q([ft()], $.prototype, "message", void 0), Q([ft()], $.prototype, "busy", void 0), Q([ft()], $.prototype, "showUnavailable", void 0), customElements.get("taskflow-ui") || customElements.define("taskflow-ui", $);
//#endregion
export { $ as TaskFlowUi };
