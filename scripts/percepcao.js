/** Liga as regras ao mundo: por quais atores o usuário enxerga e o que eles percebem. */
import { MODULE_ID } from "./modulo.js";
import { normalizarConfig, percebe, algumPercebe, aparenciaPara } from "./regras.js";

let previa = null; // id do ator em "Ver como" (só mestre)
let cache = null;

export const lerConfig = (doc) => normalizarConfig(doc?.flags?.[MODULE_ID]?.config);
export const temRegra = (doc) => !!doc?.flags?.[MODULE_ID]?.config;

export const verComo = () => previa;
export function definirVerComo(id) {
	previa = game.user.isGM && id && game.actors.has(id) ? id : null;
	cache = null;
}
export const esquecerOlhos = () => (cache = null);

/**
 * Ids dos atores pelos quais este usuário enxerga; null quando enxerga tudo (mestre fora da
 * prévia). Jogador: os tokens que está controlando; sem nenhum, o personagem dele; sem
 * personagem na cena, os tokens que possui. Permissão de observador não empresta os olhos.
 */
export function olhos() {
	if (previa) return [previa];
	if (game.user.isGM) return null;
	return (cache ??= calcularOlhos());
}

function calcularOlhos() {
	const cv = globalThis.canvas;
	const atores = (docs) => [...new Set(docs.filter((t) => t.isOwner && t.actorId).map((t) => t.actorId))];
	const controlados = atores((cv?.tokens?.controlled ?? []).map((t) => t.document));
	if (controlados.length) return controlados;

	const personagem = game.user.character?.id;
	const naCena = cv?.scene?.tokens.contents ?? [];
	if (personagem && (!naCena.length || naCena.some((t) => t.actorId === personagem))) return [personagem];
	return [...new Set([personagem, ...atores(naCena)].filter(Boolean))];
}

/* -------------------------------------------- */
/*  Perguntas sobre um token                    */
/* -------------------------------------------- */

export function usuarioPercebe(doc) {
	const config = lerConfig(doc);
	if (!config.visibilidade.ativo) return true;
	const o = olhos();
	return !o || algumPercebe(config, o, doc.actorId);
}

/**
 * Uma fonte de visão específica pode revelar o token? Evita que Loraine veja o fantasma
 * que só Jerome percebe quando as duas visões estão ativas na mesma tela.
 */
export function fontePercebe(fonte, doc) {
	if (game.user.isGM) return true;
	const config = lerConfig(doc);
	if (!config.visibilidade.ativo) return true;
	const o = olhos();
	if (!o.length) return config.visibilidade.padrao;
	return o.includes(fonte?.actorId) && percebe(config, fonte.actorId, doc.actorId);
}

export function aparenciaDoUsuario(doc) {
	const config = lerConfig(doc);
	if (!config.aparencias.ativo) return null;
	const o = olhos();
	return o ? aparenciaPara(config, o, doc.actorId) : null;
}

/** Atores de jogadores que interessam à mesa: personagens, tokens da cena e já citados. */
export function observadores(doc = null) {
	const ids = new Set();
	for (const u of game.users) if (!u.isGM && u.character) ids.add(u.character.id);
	for (const t of globalThis.canvas?.scene?.tokens ?? []) if (game.actors.get(t.actorId)?.hasPlayerOwner) ids.add(t.actorId);
	if (doc) {
		const c = lerConfig(doc);
		for (const x of [...c.visibilidade.excecoes, ...c.aparencias.atribuicoes]) ids.add(x.ator);
		ids.delete(doc.actorId);
	}
	return [...ids]
		.map((id) => game.actors.get(id))
		.filter(Boolean)
		.sort((a, b) => a.name.localeCompare(b.name, game.i18n.lang));
}
