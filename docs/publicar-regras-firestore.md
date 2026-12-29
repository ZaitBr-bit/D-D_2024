# Publicar as regras do Firestore

Publicar **substitui todo o conjunto de regras** do projeto `ded2024`. O que existir só no
console e não estiver em `firestore.rules` deixa de valer. A publicação é feita pelo dono.

## Antes

1. Rodar os testes no emulador, em `testes/e2e` (precisa de JDK 21 ou mais novo no `PATH`):

   ```
   npx firebase emulators:exec --config ../../firebase.json --project demo-dnd --only firestore "node --test ../regras/emulador/firestore-rules.test.mjs"
   ```

2. Abrir o console do Firebase, projeto `ded2024`, em Firestore Database → Regras.
3. Copiar o texto publicado e guardar num arquivo fora do repositório. É a cópia de retorno.
4. Comparar com `firestore.rules`:
   - o bloco `users/` precisa manter para o dono tudo o que as regras atuais permitem, ou a
     sincronização para;
   - regra do console para outra coleção ou condição precisa ser trazida para o arquivo antes.

## Publicar

Ordem: **publicar as regras primeiro, depois o site**. Com o código novo no ar antes das regras, as
telas de mesa recusam com "A mesa recusou o acesso."

1. Colar o conteúdo de `firestore.rules` no editor do console.
2. Clicar em **Publicar**. A propagação pode levar alguns minutos.

Quem já publicou as regras das mesas precisa publicar de novo para trocar o código e retirar
jogador. As regras novas funcionam com o site anterior. Com as antigas, essas duas ações respondem
"A mesa recusou o acesso.", e a retirada já terá tirado as fichas do jogador.

Quem já publicou as regras precisa publicar de novo antes de publicar o site com o
compartilhamento de ficha por código. Com as regras antigas, compartilhar é recusado e o resto
funciona.

## Conferir a sincronização

Com uma conta real, logo após publicar:

1. Entrar no app, alterar uma ficha e confirmar que o status de sincronização fica sem erro.
2. Em outro aparelho ou janela anônima, entrar com a mesma conta e ver a alteração.
3. Criar e excluir uma ficha de teste.
4. Mudar as pastas de fichas e ver a mudança no outro aparelho.

Erro `permission-denied` em qualquer passo: voltar atrás.

## Voltar atrás

No mesmo editor, escolher a versão anterior no histórico de regras, ao lado do texto, e
publicá-la de novo. Se ela não aparecer, colar a cópia guardada e publicar.

### Com mesas em uso

Voltar as regras com mesas em uso **desvincula toda ficha na mesa que for aberta ou reconectar**, e
restaurar as regras novas não desfaz isso: cada jogador precisa colocar a ficha de novo.

Prefira corrigir para a frente, ou republicar as regras novas com apenas o bloco `users/` corrigido.

## Acompanhar o uso

Fichas compartilhadas são lidas sem conta (`compartilhados/{codigo}`). As leituras aparecem no
console, projeto `ded2024`, em Firestore Database → Uso. O limite gratuito é de 50 mil leituras por
dia para o app inteiro: ao estourar, a sincronização e as mesas param junto até o dia seguinte.

Em caso de abuso, no bloco `match /compartilhados/{codigo}` de `firestore.rules`, trocar
`allow get: if true;` por `allow get: if logado();` e publicar. Quem abrir o código passa a
precisar de conta.
