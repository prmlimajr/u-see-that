import test from "node:test";
import assert from "node:assert/strict";
import { VERDADEIRA, normalizarConfig, percebe, algumPercebe, aparenciaPara, trocarPar } from "../scripts/regras.js";

const fantasma = (extra = {}) => normalizarConfig({ visibilidade: { ativo: true, excecoes: [{ ator: "jerome", ve: true }], ...extra } });
const bruxa = (extra = {}) =>
	normalizarConfig({
		aparencias: {
			ativo: true,
			lista: [{ id: "aranha", nome: "Aranha", img: "a.webp" }, { id: "pai", nome: "Pai morto" }, { id: "velha", nome: "Velhinha" }],
			atribuicoes: [{ ator: "loraine", aparencia: "aranha" }, { ator: "jerome", aparencia: "pai" }],
			...extra
		}
	});

test("fantasma: só quem o mestre marcou percebe", () => {
	assert.equal(percebe(fantasma(), "loraine"), false);
	assert.equal(percebe(fantasma(), "jerome"), true);
	assert.equal(algumPercebe(fantasma(), ["loraine", "jerome"]), true);
	assert.equal(algumPercebe(fantasma(), []), false);
});

test("sem regra ligada todos percebem", () => {
	assert.equal(percebe(normalizarConfig(undefined), "loraine"), true);
	assert.equal(algumPercebe(normalizarConfig({}), []), true);
});

test("os demais seguem o padrão e a escolha individual vale mais", () => {
	const c = fantasma({ padrao: true, excecoes: [{ ator: "loraine", ve: false }] });
	assert.equal(percebe(c, "loraine"), false);
	assert.equal(percebe(c, "outro"), true);
	assert.equal(algumPercebe(c, []), true);
});

test("um ator sempre percebe a si mesmo, como é", () => {
	assert.equal(percebe(fantasma(), "fantasma", "fantasma"), true);
	assert.equal(aparenciaPara(bruxa({ padrao: "velha" }), ["bruxa"], "bruxa"), null);
});

test("bruxa: cada um vê o próprio pesadelo", () => {
	assert.equal(aparenciaPara(bruxa(), ["loraine"]).nome, "Aranha");
	assert.equal(aparenciaPara(bruxa(), ["jerome"]).nome, "Pai morto");
	assert.equal(aparenciaPara(bruxa(), ["jerome", "loraine"]).nome, "Pai morto");
});

test("os demais e a forma verdadeira", () => {
	assert.equal(aparenciaPara(bruxa(), ["outro"]), null);
	assert.equal(aparenciaPara(bruxa({ padrao: "velha" }), ["outro"]).nome, "Velhinha");
	assert.equal(aparenciaPara(bruxa({ padrao: "velha", atribuicoes: [{ ator: "outro", aparencia: VERDADEIRA }] }), ["outro"]), null);
	assert.equal(aparenciaPara(bruxa({ ativo: false }), ["loraine"]), null);
});

test("aparência excluída limpa atribuições e padrão", () => {
	const c = normalizarConfig({ aparencias: { ativo: true, lista: [], atribuicoes: [{ ator: "loraine", aparencia: "x" }], padrao: "x" } });
	assert.deepEqual(c.aparencias.atribuicoes, []);
	assert.equal(c.aparencias.padrao, VERDADEIRA);
});

test("dados inválidos viram valores seguros e normalizar é estável", () => {
	const c = normalizarConfig({ visibilidade: { sentidos: ["antigo"] }, aparencias: { lista: [{ id: "a", escala: "abc", cor: "red" }, { id: "b", escala: "99" }] } });
	assert.equal(c.aparencias.lista[0].escala, 1);
	assert.equal(c.aparencias.lista[0].cor, "#ffffff");
	assert.equal(c.aparencias.lista[1].escala, 5);
	assert.equal("sentidos" in c.visibilidade, false);
	assert.deepEqual(normalizarConfig(c), c);
});

test("trocarPar substitui e remove", () => {
	assert.deepEqual(trocarPar([{ ator: "a", ve: true }], "a", { ve: false }), [{ ator: "a", ve: false }]);
	assert.deepEqual(trocarPar([{ ator: "a", ve: true }], "a", null), []);
});
