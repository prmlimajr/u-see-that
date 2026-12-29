import { MODULE_ID, L, el, icone } from "./modulo.js";
import { percebe } from "./regras.js";
import { lerConfig, temRegra, verComo } from "./percepcao.js";
import { estenderDocumentos, estenderCanvas, registrarGanchos, aoAtualizar } from "./cena.js";
import { JanelaToken, Painel, mudarConfig, trocarVerComo } from "./janelas.js";

Hooks.once("init", () => {
	game.settings.register(MODULE_ID, "duracaoMorph", {
		name: "USEETHAT.Config.Morph.Nome",
		hint: "USEETHAT.Config.Morph.Dica",
		scope: "world",
		config: true,
		type: Number,
		range: { min: 0, max: 5, step: 0.25 },
		default: 1.5
	});
	game.settings.register(MODULE_ID, "ocultarNoCombate", {
		name: "USEETHAT.Config.Combate.Nome",
		hint: "USEETHAT.Config.Combate.Dica",
		scope: "world",
		config: true,
		type: Boolean,
		default: true,
		onChange: () => ui.combat?.render()
	});
	game.settings.registerMenu(MODULE_ID, "painel", {
		name: "USEETHAT.Painel.Titulo",
		label: "USEETHAT.Painel.Abrir",
		hint: "USEETHAT.Painel.Dica",
		icon: "fa-solid fa-eye",
		type: Painel,
		restricted: true
	});

	estenderDocumentos();
	registrarGanchos();

	const documento = (t) => t?.document ?? t;
	const soMestre = () => {
		if (!game.user.isGM) throw new Error(`${MODULE_ID} | GM only`);
	};
	game.modules.get(MODULE_ID).api = {
		abrir: (token) => JanelaToken.abrir(documento(token)),
		abrirPainel: () => Painel.abrir(),
		verComo: (ator) => trocarVerComo(ator?.id ?? ator ?? null),
		percebe: (token, ator) => percebe(lerConfig(documento(token)), ator?.id ?? ator, documento(token).actorId),
		/** Liga ou desliga as regras já preparadas: { visibilidade: true, aparencias: false }. */
		ligar: (token, { visibilidade, aparencias } = {}) => {
			soMestre();
			return mudarConfig(documento(token), (c) => {
				if (visibilidade !== undefined) c.visibilidade.ativo = !!visibilidade;
				if (aparencias !== undefined) c.aparencias.ativo = !!aparencias;
			});
		}
	};
});

Hooks.once("setup", estenderCanvas);

aoAtualizar(() => {
	// O ator da prévia pode ter sido excluído.
	if (verComo() && !game.actors.has(verComo())) return trocarVerComo(null);
	Painel.redesenhar();
	JanelaToken.redesenharTodas();
});

Hooks.on("getSceneControlButtons", (controles) => {
	if (!controles.tokens?.tools) return;
	controles.tokens.tools[MODULE_ID] = {
		name: MODULE_ID,
		order: Object.keys(controles.tokens.tools).length + 1,
		title: "USEETHAT.Painel.Titulo",
		icon: "fa-solid fa-eye",
		button: true,
		visible: game.user.isGM,
		onChange: () => Painel.abrir()
	};
});

Hooks.on("renderTokenHUD", (hud, html) => {
	const doc = hud.object?.document;
	const coluna = html.querySelector?.(".col.left");
	if (!game.user.isGM || !doc || !coluna || coluna.querySelector(".ust-hud")) return;
	const c = lerConfig(doc);
	const ativo = temRegra(doc) && (c.visibilidade.ativo || c.aparencias.ativo);
	coluna.append(
		el(
			"button",
			{
				type: "button",
				class: `control-icon ust-hud ${ativo ? "active" : ""}`,
				"data-tooltip": L("Botao"),
				"aria-label": L("Botao"),
				on: {
					click: (e) => {
						e.preventDefault();
						e.stopPropagation();
						JanelaToken.abrir(doc);
					}
				}
			},
			icone("fa-hand-sparkles")
		)
	);
});
