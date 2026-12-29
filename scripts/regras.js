/**
 * Regras puras: quem percebe um token e com que aparência. Nada aqui depende do Foundry.
 * Só as escolhas do mestre contam; nada é lido da ficha dos personagens.
 *
 * Olhos são ids dos atores pelos quais o usuário enxerga.
 * Configuração do token:
 * {
 *   visibilidade: { ativo, excecoes: [{ ator, ve }], padrao },
 *   aparencias: { ativo, lista: [aparencia], atribuicoes: [{ ator, aparencia }], padrao }
 * }
 * `padrao` vale para quem não tem escolha própria.
 */

/** Valor de atribuição que significa "vê a forma verdadeira". */
export const VERDADEIRA = "verdadeira";

const lista = (v) => (Array.isArray(v) ? v : []);
const texto = (v) => (typeof v === "string" ? v.trim() : "");

export function normalizarAparencia(a) {
	const escala = Number(a?.escala);
	return {
		id: String(a?.id ?? ""),
		nome: texto(a?.nome),
		img: texto(a?.img),
		escala: Number.isFinite(escala) && escala > 0 ? Math.min(Math.max(escala, 0.2), 5) : 1,
		cor: /^#[0-9a-f]{6}$/i.test(a?.cor ?? "") ? a.cor.toLowerCase() : "#ffffff"
	};
}

export function normalizarConfig(bruto) {
	const v = bruto?.visibilidade ?? {};
	const a = bruto?.aparencias ?? {};
	const aparencias = lista(a.lista).map(normalizarAparencia).filter((x) => x.id);
	const existe = (id) => id === VERDADEIRA || aparencias.some((x) => x.id === id);
	return {
		visibilidade: {
			ativo: !!v.ativo,
			excecoes: lista(v.excecoes).filter((e) => e?.ator).map((e) => ({ ator: e.ator, ve: !!e.ve })),
			padrao: !!v.padrao
		},
		aparencias: {
			ativo: !!a.ativo,
			lista: aparencias,
			atribuicoes: lista(a.atribuicoes).filter((x) => x?.ator && existe(x.aparencia)).map((x) => ({ ator: x.ator, aparencia: x.aparencia })),
			padrao: existe(a.padrao) ? a.padrao : VERDADEIRA
		}
	};
}

/** Este ator percebe o token? `alvo` é o ator do próprio token, que sempre se percebe. */
export function percebe(config, olho, alvo = null) {
	const v = config.visibilidade;
	if (!v.ativo || olho === alvo) return true;
	return v.excecoes.find((e) => e.ator === olho)?.ve ?? v.padrao;
}

/** Sem nenhum olho (espectador), vale o que o mestre definiu para os demais. */
export const algumPercebe = (config, olhos, alvo = null) =>
	olhos.length ? olhos.some((o) => percebe(config, o, alvo)) : !config.visibilidade.ativo || config.visibilidade.padrao;

/**
 * Aparência que estes olhos veem, ou null para a forma verdadeira.
 * Ordem: escolha individual (o primeiro olho decide); o próprio ator se vê como é;
 * por fim, o que vale para os demais.
 */
export function aparenciaPara(config, olhos, alvo = null) {
	const a = config.aparencias;
	if (!a.ativo) return null;
	const achar = (id) => (id === VERDADEIRA ? null : (a.lista.find((x) => x.id === id) ?? null));
	for (const o of olhos) {
		const escolha = a.atribuicoes.find((x) => x.ator === o);
		if (escolha) return achar(escolha.aparencia);
	}
	return olhos.includes(alvo) ? null : achar(a.padrao);
}

/** Troca, em uma lista de pares por ator, o valor de um ator. `par` nulo remove. */
export const trocarPar = (pares, ator, par) => [...pares.filter((p) => p.ator !== ator), ...(par ? [{ ator, ...par }] : [])];
