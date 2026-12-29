/** Janela de um token (quem percebe e como) e painel geral do mestre. */
import { MODULE_ID, L, el, icone, botao, chave, seletor, Janela } from "./modulo.js";
import { VERDADEIRA, percebe, normalizarConfig, trocarPar } from "./regras.js";
import { lerConfig, temRegra, observadores, verComo, definirVerComo } from "./percepcao.js";
import { agendar } from "./cena.js";

const VIDEO = /\.(webm|mp4|m4v|ogv)(\?|$)/i;

const miniatura = (src) => {
	if (src && VIDEO.test(src)) return el("video", { class: "ust-mini", src, muted: true });
	return el("img", { class: "ust-mini", src: src || "icons/svg/mystery-man.svg", alt: "" });
};

/** Grava em fila: cada mudança parte do resultado da anterior, mesmo com cliques rápidos. */
let fila = Promise.resolve();
const enfileirar = (f) => (fila = fila.then(f).catch((e) => ui.notifications.error(e.message, { console: true })));

export const mudarConfig = (doc, mudar) =>
	enfileirar(() => {
		const c = lerConfig(doc);
		mudar(c);
		return doc.setFlag(MODULE_ID, "config", normalizarConfig(c));
	});

/* -------------------------------------------- */
/*  Token                                       */
/* -------------------------------------------- */

export class JanelaToken extends Janela {
	static DEFAULT_OPTIONS = {
		classes: ["ust"],
		position: { width: 600, height: 640 },
		window: { icon: "fa-solid fa-eye", resizable: true }
	};

	static #abertas = new Map();

	static abrir(doc) {
		if (!game.user.isGM || !doc) return;
		let j = JanelaToken.#abertas.get(doc.uuid);
		if (!j) JanelaToken.#abertas.set(doc.uuid, (j = new JanelaToken(doc)));
		return j.render({ force: true });
	}

	static redesenharTodas() {
		for (const j of JanelaToken.#abertas.values()) {
			if (j.doc.parent?.tokens.has(j.doc.id)) j.redesenhar();
			else j.close();
		}
	}

	constructor(doc) {
		super({ id: `ust-token-${doc.id}` });
		this.doc = doc;
	}

	get title() {
		return L("Token.Titulo", { nome: this.doc._source.name || this.doc.actor?.name || "" });
	}

	_onClose(opcoes) {
		super._onClose(opcoes);
		JanelaToken.#abertas.delete(this.doc.uuid);
	}

	#mudar(f) {
		return mudarConfig(this.doc, f);
	}

	async _renderHTML() {
		const c = lerConfig(this.doc);
		return el(
			"div",
			{ class: "ust-corpo" },
			el(
				"section",
				{ class: `ust-cartao ${c.visibilidade.ativo ? "ligado" : ""}` },
				chave(L("Token.Visibilidade"), c.visibilidade.ativo, (v) => this.#mudar((x) => (x.visibilidade.ativo = v)), "vis"),
				c.visibilidade.ativo && el("p", { class: "ust-dica" }, L("Token.VisibilidadeDica"))
			),
			el(
				"section",
				{ class: `ust-cartao ${c.aparencias.ativo ? "ligado" : ""}` },
				chave(
					L("Token.Aparencias"),
					c.aparencias.ativo,
					(v) =>
						this.#mudar((x) => {
							x.aparencias.ativo = v;
							if (v && !x.aparencias.lista.length) x.aparencias.lista.push({ id: foundry.utils.randomID(8) });
						}),
					"apa"
				),
				c.aparencias.ativo && [
					el("p", { class: "ust-dica" }, L("Token.AparenciasDica")),
					c.aparencias.lista.map((a) => this.#aparencia(a)),
					botao({ icone: "fa-plus", texto: L("Token.NovaAparencia"), acao: () => this.#mudar((x) => x.aparencias.lista.push({ id: foundry.utils.randomID(8) })) })
				]
			),
			(c.visibilidade.ativo || c.aparencias.ativo) && this.#tabela(c),
			el(
				"footer",
				{ class: "ust-rodape" },
				botao({ icone: "fa-table-list", texto: L("Painel.Abrir"), acao: () => Painel.abrir() }),
				game.actors.has(this.doc.actorId) && botao({ icone: "fa-user-gear", texto: L("Token.SalvarAtor"), acao: () => this.#salvarNoAtor() })
			)
		);
	}

	#aparencia(a) {
		const mudar = (campo, valor) =>
			this.#mudar((c) => {
				const alvo = c.aparencias.lista.find((x) => x.id === a.id);
				if (alvo) alvo[campo] = valor;
			});
		const campo = (nome, tipo, extra = {}) =>
			el("input", { type: tipo, value: a[nome], "data-foco": `${a.id}.${nome}`, on: { change: (e) => mudar(nome, e.currentTarget.value) }, ...extra });
		const escolher = () => {
			const FP = foundry.applications.apps.FilePicker.implementation;
			new FP({ type: "imagevideo", current: a.img || this.doc._source.texture.src, callback: (caminho) => mudar("img", caminho) }).render({ force: true });
		};
		return el(
			"div",
			{ class: "ust-aparencia" },
			el("button", { type: "button", class: "ust-retrato", "data-tooltip": L("Token.EscolherImagem"), "aria-label": L("Token.EscolherImagem"), on: { click: escolher } }, miniatura(a.img || this.doc._source.texture.src)),
			el(
				"div",
				{ class: "ust-campos" },
				el("label", { class: "largo" }, L("Token.NomeMostrado"), campo("nome", "text", { placeholder: this.doc._source.name })),
				el("label", { class: "largo" }, L("Token.Imagem"), campo("img", "text", { placeholder: this.doc._source.texture.src })),
				el("label", {}, L("Token.Escala"), campo("escala", "number", { min: 0.2, max: 5, step: 0.1 })),
				el("label", {}, L("Token.Cor"), campo("cor", "color"))
			),
			botao({
				icone: "fa-trash",
				dica: L("Token.ExcluirAparencia"),
				classe: "perigo",
				acao: () => this.#mudar((c) => (c.aparencias.lista = c.aparencias.lista.filter((x) => x.id !== a.id)))
			})
		);
	}

	#tabela(c) {
		const v = c.visibilidade.ativo;
		const a = c.aparencias.ativo;
		const nomes = c.aparencias.lista.map((x, i) => [x.id, x.nome || `${L("Token.NovaAparencia")} ${i + 1}`]);
		const formas = [[VERDADEIRA, L("Token.FormaVerdadeira")], ...nomes];
		const linha = (ator) => {
			const escolha = c.aparencias.atribuicoes.find((x) => x.ator === ator.id)?.aparencia ?? "";
			return el(
				"tr",
				{},
				el("td", {}, el("div", { class: "ust-nome" }, miniatura(ator.img), el("span", {}, ator.name))),
				v &&
					el(
						"td",
						{},
						this.#olho(percebe(c, ator.id), ator.name, `v.${ator.id}`, (ve) => this.#mudar((k) => (k.visibilidade.excecoes = trocarPar(k.visibilidade.excecoes, ator.id, { ve }))))
					),
				a &&
					el(
						"td",
						{},
						seletor(
							[["", L("Token.IgualDemais")], ...formas],
							escolha,
							(x) => this.#mudar((k) => (k.aparencias.atribuicoes = trocarPar(k.aparencias.atribuicoes, ator.id, x ? { aparencia: x } : null))),
							{ "data-foco": `a.${ator.id}`, "aria-label": `${L("Token.Ve")} ${ator.name}` }
						)
					)
			);
		};
		const atores = observadores(this.doc);
		return el(
			"section",
			{ class: "ust-cartao" },
			!atores.length && el("p", { class: "ust-dica" }, L("Painel.SemAtores")),
			el(
					"table",
					{ class: "ust-tabela" },
					el("thead", {}, el("tr", {}, el("th", {}, L("Token.Personagem")), v && el("th", {}, L("Token.Percebe")), a && el("th", {}, L("Token.Ve")))),
					el(
						"tbody",
						{},
						atores.map(linha),
						el(
							"tr",
							{ class: "ust-demais" },
							el("td", {}, L("Token.Demais")),
							v && el("td", {}, this.#olho(c.visibilidade.padrao, L("Token.Demais"), "v.*", (ve) => this.#mudar((k) => (k.visibilidade.padrao = ve)))),
							a && el("td", {}, seletor(formas, c.aparencias.padrao, (x) => this.#mudar((k) => (k.aparencias.padrao = x)), { "data-foco": "a.*", "aria-label": L("Token.Demais") }))
						)
					)
				)
		);
	}

	/** Botão que mostra e troca se alguém vê o token. */
	#olho(ve, nome, foco, aoMudar) {
		return el(
			"button",
			{ type: "button", class: `ust-botao ust-olho ${ve ? "ve" : ""}`, "aria-pressed": String(ve), "aria-label": `${L("Token.Percebe")} ${nome}`, "data-foco": foco, on: { click: () => aoMudar(!ve) } },
			icone(ve ? "fa-eye" : "fa-eye-slash"),
			el("span", {}, L(ve ? "Token.Vendo" : "Token.NaoVendo"))
		);
	}

	#salvarNoAtor() {
		return enfileirar(async () => {
			const ator = game.actors.get(this.doc.actorId);
			await ator.update({ prototypeToken: { flags: { [MODULE_ID]: { config: lerConfig(this.doc) } } } });
			ui.notifications.info(L("Token.SalvoAtor", { nome: ator.name }));
		});
	}
}

/* -------------------------------------------- */
/*  Painel                                      */
/* -------------------------------------------- */

export class Painel extends Janela {
	static DEFAULT_OPTIONS = {
		id: "ust-painel",
		classes: ["ust"],
		position: { width: 620, height: 420 },
		window: { icon: "fa-solid fa-eye", resizable: true, title: "USEETHAT.Painel.Titulo" }
	};

	static #app = null;
	static abrir() {
		if (!game.user.isGM) return;
		Painel.#app ??= new Painel();
		return Painel.#app.render({ force: true });
	}
	static redesenhar() {
		Painel.#app?.redesenhar();
	}

	async _renderHTML() {
		const atores = observadores();
		const comRegra = (canvas?.scene?.tokens.contents ?? []).filter((t) => temRegra(t));
		return el(
			"div",
			{ class: "ust-corpo" },
			el(
				"section",
				{ class: `ust-cartao ust-previa ${verComo() ? "ligado" : ""}` },
				el("label", {}, el("strong", {}, L("Painel.VerComo")), seletor([["", L("Painel.Mestre")], ...atores.map((a) => [a.id, a.name])], verComo() ?? "", trocarVerComo, { "data-foco": "previa" }))
			),
			el(
				"section",
				{ class: "ust-cartao" },
				el("h2", {}, L("Painel.Regras")),
				comRegra.length ? comRegra.map((t) => this.#token(t)) : el("p", { class: "ust-dica" }, L("Painel.SemRegras"))
			)
		);
	}

	#token(doc) {
		const c = lerConfig(doc);
		return el(
			"div",
			{ class: "ust-linha" },
			el("button", { type: "button", class: "ust-link", on: { click: () => JanelaToken.abrir(doc) } }, miniatura(doc._source.texture.src), el("span", {}, doc._source.name)),
			chave(L("Token.Visibilidade"), c.visibilidade.ativo, (v) => mudarConfig(doc, (x) => (x.visibilidade.ativo = v)), `${doc.id}.v`),
			chave(L("Token.Aparencias"), c.aparencias.ativo, (v) => mudarConfig(doc, (x) => (x.aparencias.ativo = v)), `${doc.id}.a`)
		);
	}
}

/* -------------------------------------------- */
/*  Prévia                                      */
/* -------------------------------------------- */

export function trocarVerComo(id) {
	definirVerComo(id);
	document.getElementById("ust-faixa")?.remove();
	const ator = verComo() && game.actors.get(verComo());
	if (ator) {
		document.body.append(
			el("div", { id: "ust-faixa", role: "status" }, icone("fa-eye"), el("span", {}, L("Previa.Faixa", { nome: ator.name })), botao({ icone: "fa-xmark", dica: L("Previa.Sair"), acao: () => trocarVerComo(null) }))
		);
	}
	agendar();
}
