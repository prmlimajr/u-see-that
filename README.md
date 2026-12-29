# U See That?

Módulo do Foundry VTT (v14) para o mestre decidir **quem enxerga** cada token e **com que aparência**. Funciona com qualquer sistema.

Só o mestre controla as duas coisas. Nada é lido da ficha: magias, poderes e efeitos dos personagens não mudam o que eles veem.

## Um fantasma que só Jerome vê

1. Clique com o botão direito no token do fantasma e no botão de **mão com brilhos**.
2. Ligue **Só alguns veem**. O token some para todos os jogadores.
3. Na tabela, clique em **Não vê** na linha de Jerome para mudar para **Vê**.

Loraine não vê o token, a luz que ele emite nem o turno dele no rastreador de combate. Paredes, luz e alcance da visão continuam valendo para Jerome. **Os demais** vale para quem você ainda não marcou.

## Uma bruxa que cada um vê como seu pior pesadelo

1. Na mesma janela, ligue **Aparências diferentes**.
2. Crie uma aparência para cada pesadelo: imagem, nome, escala e tom.
3. Na coluna **Vê como**, escolha o que cada personagem vê.

O disfarce vale para o token, o nome, o rastreador de combate e o autor das mensagens novas no chat. Prepare tudo com a chave desligada e ligue quando a bruxa lançar o feitiço.

### Transformação

Quando você muda a aparência, quem está vendo o token assiste a um **morph** da imagem atual para a nova. O mesmo acontece ao ligar ou desligar o disfarce. A duração fica nas configurações do módulo (1,5 segundo; zero troca na hora). Quando é o jogador que troca de personagem, a imagem muda sem efeito, porque a criatura não se transformou.

O mestre vê sempre a forma verdadeira. Para assistir ao morph, use **Ver a cena como**.

As duas regras podem ser usadas no mesmo token. **Usar em novos tokens deste ator** copia as regras para o protótipo do ator.

## Por quais olhos o jogador enxerga

1. Os tokens que ele está controlando.
2. Sem nenhum selecionado, o personagem definido no usuário dele.
3. Se esse personagem não estiver na cena, também os tokens que ele possui.

Permissão de observador sobre o personagem de um colega não empresta os olhos dele. Um personagem sempre vê a si mesmo, e um token selecionado continua visível para quem o controla.

O mestre vê tudo, com um selo no canto dos tokens que têm regra ligada. Em **Ver a cena como**, no painel (botão do olho nos controles de token), ele confere o que um personagem percebe. Tokens que o mestre tiver selecionado continuam visíveis nessa prévia.

## Limites

- O Foundry envia os dados da cena a todos os clientes. Um jogador que mexa no console do navegador consegue descobrir o token e a forma verdadeira.
- A condição **Invisível** do Foundry é outra regra, e as duas se somam. Para o fantasma, use só este módulo.
- Mensagens já exibidas no chat não mudam quando o disfarce é ligado ou desligado.

## Macros

```js
const ust = game.modules.get("u-see-that").api;
ust.ligar(token, { aparencias: true });              // ativa o que já foi preparado
ust.percebe(token, game.actors.getName("Jerome"));   // true ou false
ust.verComo(game.actors.getName("Loraine"));         // null volta à visão do mestre
ust.abrir(token);
ust.abrirPainel();
```

## Desenvolvimento

`node --test testes/*.test.mjs`
