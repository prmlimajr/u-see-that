/** Aplica a percepção no canvas, no rastreador de combate e no chat. */
import { MODULE_ID } from "./modulo.js";
import { usuarioPercebe, fontePercebe, aparenciaDoUsuario, esquecerOlhos, lerConfig, temRegra, verComo } from "./percepcao.js";

let pronto = false; // só há disfarces depois que atores e cenas existem
const ouvintes = new Set();
export const aoAtualizar = (f) => ouvintes.add(f);

/** Muda só quando o mestre altera as aparências, não quando o jogador troca de token. */
const versao = (doc) => (temRegra(doc) ? JSON.stringify(lerConfig(doc).aparencias) : "");
const chaveDe = (a) => (a ? JSON.stringify(a) : "");
/** Cópias (arrasto, configuração do token) mostram os dados reais e nunca o disfarce. */
const ehOriginal = (doc) => !!doc.id && doc.parent?.tokens?.get(doc.id) === doc;

/* -------------------------------------------- */
/*  Classes de documento (no init)              */
/* -------------------------------------------- */

export function estenderDocumentos() {
	/* O disfarce entra nos dados derivados: só existe neste cliente e nunca vai para o banco.
	   Assim a placa de nome, o anel e o combate já seguem a aparência sem código próprio. */
	CONFIG.Token.documentClass = class TokenDocumentUST extends CONFIG.Token.documentClass {
		prepareDerivedData() {
			const a = pronto && temRegra(this) && ehOriginal(this) ? aparenciaDoUsuario(this) : null;
			this.ustChave = chaveDe(a);
			if (a) {
				if (a.nome) this.name = a.nome;
				if (a.img) {
					this.texture.src = a.img;
					this.texture.scaleX = this.texture.scaleY = a.escala;
					this.texture.tint = foundry.utils.Color.from(a.cor);
					if (this.ring.enabled) {
						this.ring.subject.texture = a.img;
						this.ring.subject.scale = 1;
					}
				}
			}
			super.prepareDerivedData();
		}
	};

	CONFIG.Combatant.documentClass = class CombatantUST extends CONFIG.Combatant.documentClass {
		get visible() {
			if (!super.visible) return false;
			if (game.user.isGM || !game.settings.get(MODULE_ID, "ocultarNoCombate")) return true;
			return !this.token || usuarioPercebe(this.token);
		}
	};
}

/* -------------------------------------------- */
/*  Token no canvas (no setup)                  */
/* -------------------------------------------- */

export function estenderCanvas() {
	CONFIG.Token.objectClass = class TokenUST extends CONFIG.Token.objectClass {
		get isVisible() {
			if (!super.isVisible) return false;
			if (this.isPreview || this.controlled || usuarioPercebe(this.document)) return true;
			this.detectionFilter = null;
			return false;
		}

		/** A luz de um token não percebido denunciaria a posição dele. */
		_isLightSource() {
			return super._isLightSource() && usuarioPercebe(this.document);
		}

		async _draw(opcoes) {
			const doc = this.document;
			// Token recém-criado: os dados foram preparados antes de ele entrar na cena.
			if (temRegra(doc) && ehOriginal(doc) && doc.ustChave !== chaveDe(aparenciaDoUsuario(doc))) this.stopAnimation({ reset: true });
			this.ustDesenhada = doc.ustChave ?? "";
			this.ustPercebido = usuarioPercebe(doc);
			this.ustVersao ??= versao(doc);
			await super._draw(opcoes);
		}
	};

	const { DetectionMode } = foundry.canvas.perception;
	const original = DetectionMode.prototype.testVisibility;
	DetectionMode.prototype.testVisibility = function (fonte, modo, config) {
		const alvo = config?.object;
		if (alvo instanceof foundry.canvas.placeables.Token && !fontePercebe(fonte?.object?.document, alvo.document)) return false;
		return original.call(this, fonte, modo, config);
	};
}

/* -------------------------------------------- */
/*  Atualização                                 */
/* -------------------------------------------- */

let espera = null;
/** Junta mudanças próximas; trocar de token, por exemplo, solta um e pega outro. */
export function agendar() {
	esquecerOlhos();
	clearTimeout(espera);
	espera = setTimeout(atualizar, 20);
}

function atualizar() {
	if (!canvas?.ready) {
		for (const f of ouvintes) f();
		return;
	}
	let mudou = false;
	for (const token of canvas.tokens.placeables) {
		const doc = token.document;
		if (!temRegra(doc) && !token.ustDesenhada && token.ustPercebido !== false) {
			if (token.ustSelo) desenharSelo(token);
			continue;
		}
		const novaVersao = versao(doc);
		if (chaveDe(aparenciaDoUsuario(doc)) !== (token.ustDesenhada ?? "")) {
			/* A criatura se transforma diante de quem a vê. Trocar de personagem só muda o ponto
			   de vista, então a imagem troca na hora. */
			const duracao = game.settings.get(MODULE_ID, "duracaoMorph") * 1000;
			const transformar = duracao > 0 && token.ustVersao !== undefined && novaVersao !== token.ustVersao && token.visible && percebidoAgora(token);
			if (transformar) metamorfosear(token, duracao);
			else {
				// stopAnimation refaz os dados e o estado interno da animação, que guarda a textura.
				token.stopAnimation({ reset: true });
				token.ustDesenhada = doc.ustChave;
				token.renderFlags.set({ redraw: true });
			}
			doc.combatant?.reset();
			mudou = true;
		}
		token.ustVersao = novaVersao;
		const percebido = usuarioPercebe(doc);
		if (percebido !== token.ustPercebido) {
			token.ustPercebido = percebido;
			token.initializeLightSource();
			mudou = true;
		}
		token.renderFlags.set({ refreshVisibility: true });
		desenharSelo(token);
	}
	canvas.perception.update({ refreshVision: true });
	if (mudou) ui.combat?.render();
	for (const f of ouvintes) f();
}

const percebidoAgora = (token) => token.ustPercebido !== false && usuarioPercebe(token.document);

/** Transição "morph" do próprio Foundry entre a aparência atual e a nova. */
function metamorfosear(token, duracao) {
	const doc = token.document;
	doc.reset();
	token.ustDesenhada = doc.ustChave;
	const { texture, ring } = token._getAnimationData();
	/* Nome próprio: andar ou levar dano durante a transformação não a interrompe.
	   No fim, o Foundry redesenha o token com a textura nova. */
	token.animate({ texture, ring }, { name: `${token.objectId}.ust`, transition: "morph", duration: duracao }).then(() => {
		if (!token.destroyed) token.renderFlags.set({ refreshNameplate: true });
	});
}

/* -------------------------------------------- */
/*  Selo do mestre                              */
/* -------------------------------------------- */

/** Ícone no canto do token para o mestre lembrar que há regra ligada. */
async function desenharSelo(token) {
	token.ustSelo?.destroy({ children: true });
	token.ustSelo = null;
	if (!game.user.isGM || verComo() || token.isPreview || token.destroyed) return;
	const c = lerConfig(token.document);
	const icones = [c.visibilidade.ativo && "icons/svg/eye.svg", c.aparencias.ativo && "icons/svg/mystery-man.svg"].filter(Boolean);
	if (!icones.length) return;

	const selo = (token.ustSelo = token.addChild(new PIXI.Container()));
	selo.eventMode = "none";
	const lado = Math.max(14, canvas.dimensions.size * 0.22);
	const { width } = token.document.getSize();
	for (const [i, src] of icones.entries()) {
		const textura = await foundry.canvas.loadTexture(src);
		if (selo.destroyed) return;
		const fundo = selo.addChild(new PIXI.Graphics());
		const x = width - lado * (i + 0.5) - i * 2;
		fundo.lineStyle(1, 0xe2bd72, 1).beginFill(0x15110c, 0.85).drawCircle(x, lado / 2, lado / 2).endFill();
		if (!textura) continue;
		const figura = selo.addChild(new PIXI.Sprite(textura));
		figura.anchor.set(0.5);
		figura.position.set(x, lado / 2);
		figura.width = figura.height = lado * 0.7;
	}
}

/* -------------------------------------------- */
/*  Chat                                        */
/* -------------------------------------------- */

/** A mensagem guarda o nome real; para quem vê um disfarce, mostramos o disfarce. */
function disfarcarMensagem(mensagem, html) {
	const { scene, token, alias } = mensagem.speaker ?? {};
	const doc = game.scenes.get(scene)?.tokens.get(token);
	if (!doc || !temRegra(doc)) return;
	const a = aparenciaDoUsuario(doc);
	if (!a) return;
	if (a.nome && alias) {
		for (const no of html.querySelectorAll(".message-sender, .message-sender *")) {
			for (const t of no.childNodes) if (t.nodeType === Node.TEXT_NODE && t.data.trim() === alias) t.data = a.nome;
		}
	}
	if (!a.img) return;
	const reais = new Set([doc._source.texture.src, doc.actor?.img].filter(Boolean));
	for (const img of html.querySelectorAll("img")) if (reais.has(img.getAttribute("src"))) img.setAttribute("src", a.img);
}

/* -------------------------------------------- */
/*  Ganchos                                     */
/* -------------------------------------------- */

export function registrarGanchos() {
	Hooks.on("canvasInit", () => {
		pronto = true;
		esquecerOlhos();
		for (const t of canvas.scene?.tokens ?? []) if (temRegra(t)) t.reset();
	});
	Hooks.on("canvasReady", () => {
		for (const t of canvas.tokens.placeables) if (t.document.ustChave) t.document.combatant?.reset();
		agendar();
		if (canvas.tokens.placeables.some((t) => temRegra(t.document))) ui.combat?.render();
	});
	for (const g of ["controlToken", "createToken", "deleteToken", "updateToken", "updateActor", "updateUser"]) {
		Hooks.on(g, (alvo, mudanca) => {
			// Andar não muda a percepção; a visão do Foundry já cuida disso.
			if (g === "updateToken" && !["flags", "actorId", "width", "height"].some((k) => k in mudanca)) return;
			agendar();
		});
	}
	Hooks.on("renderChatMessageHTML", disfarcarMensagem);
}
