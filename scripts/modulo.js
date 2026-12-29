/** Constantes e utilidades comuns. */
export const MODULE_ID = "u-see-that";

export const L = (chave, dados) => {
	const c = `USEETHAT.${chave}`;
	return dados ? game.i18n.format(c, dados) : game.i18n.localize(c);
};

/**
 * Cria um elemento. Atributos: `class`, `on` (objeto de eventos) e qualquer outro atributo.
 * Filhos em texto entram como texto, nunca como HTML.
 */
export function el(tag, atributos = {}, ...filhos) {
	const no = document.createElement(tag);
	for (const [k, v] of Object.entries(atributos ?? {})) {
		if (v === undefined || v === null || v === false) continue;
		if (k === "class") no.className = v;
		else if (k === "on") for (const [e, f] of Object.entries(v)) no.addEventListener(e, f);
		else no.setAttribute(k, v === true ? "" : v);
	}
	for (const f of filhos.flat(Infinity)) if (f !== null && f !== undefined && f !== false) no.append(f);
	return no;
}

export const icone = (nome) => el("i", { class: `fa-solid ${nome}`, inert: true });

export function botao({ icone: ic, texto, dica, classe = "", acao, ...resto }) {
	return el(
		"button",
		{ type: "button", class: `ust-botao ${classe}`, "data-tooltip": dica, "aria-label": dica ?? texto, on: { click: acao }, ...resto },
		ic && icone(ic),
		texto && el("span", {}, texto)
	);
}

/** Interruptor ligado/desligado com rótulo. */
export function chave(rotulo, ligado, aoMudar, foco) {
	return el(
		"label",
		{ class: "ust-chave" },
		el("input", { type: "checkbox", role: "switch", checked: ligado, "data-foco": foco, on: { change: (e) => aoMudar(e.currentTarget.checked) } }),
		el("span", {}, rotulo)
	);
}

export function seletor(opcoes, valor, aoMudar, atributos = {}) {
	return el(
		"select",
		{ ...atributos, on: { change: (e) => aoMudar(e.currentTarget.value) } },
		opcoes.map(([v, t]) => el("option", { value: v, selected: v === valor }, t))
	);
}

/* Redesenhar no meio de um clique troca o botão debaixo do ponteiro e o clique se perde.
   Isso acontece quando sair de um campo de texto já salva o valor. */
let apertado = false;
const soltar = () => setTimeout(() => (apertado = false));
document.addEventListener("pointerdown", () => (apertado = true), true);
document.addEventListener("pointerup", soltar, true);
document.addEventListener("pointercancel", soltar, true);
window.addEventListener("blur", soltar);

/** Janela base: conteúdo montado com `el`, mantendo rolagem e foco ao redesenhar. */
export class Janela extends foundry.applications.api.ApplicationV2 {
	#espera = null;

	redesenhar() {
		if (!this.rendered) return;
		clearTimeout(this.#espera);
		if (apertado) this.#espera = setTimeout(() => this.redesenhar(), 40);
		else this.render();
	}

	_replaceHTML(resultado, conteudo) {
		const rolagem = conteudo.scrollTop;
		const ativo = conteudo.contains(document.activeElement) ? document.activeElement : null;
		const foco = ativo?.dataset.foco;
		// Texto ainda não confirmado não pode sumir porque outra coisa mudou na cena.
		const digitado = ativo?.matches?.('input[type="text"], input[type="number"]') ? ativo.value : null;
		conteudo.replaceChildren(resultado);
		conteudo.scrollTop = rolagem;
		const novo = foco && conteudo.querySelector(`[data-foco="${CSS.escape(foco)}"]`);
		if (!novo) return;
		novo.focus({ preventScroll: true });
		if (digitado !== null && digitado !== novo.value) {
			novo.value = digitado;
			// O navegador não dispara "change" para valor posto por script.
			novo.addEventListener("blur", () => novo.dispatchEvent(new Event("change")), { once: true });
		}
	}
}
