/* Envia um push vazio para cada telemovel subscrito.
   Nao conhece — nem pode conhecer — nada sobre o ciclo ou a gravidez:
   a decisao do que mostrar e tomada pelo service worker, no dispositivo.

   O GitHub so aceita horarios em UTC e atrasa-se com frequencia (chega a
   uma hora). Por isso a rotina e acordada duas vezes — 18h e 19h UTC, que
   correspondem as 19h em Lisboa no verao e no inverno — e as duas enviam.
   Quem garante que so aparece um aviso por dia e o service worker, que
   ja mostrou algo hoje e nao repete.

   Varios telemoveis: cada um tem o seu secret, SUBSCRICAO, SUBSCRICAO_2,
   SUBSCRICAO_3, SUBSCRICAO_4. Os que estiverem vazios sao ignorados, e
   um que falhe nao impede os outros — so se falharem todos e que a
   rotina da erro. A chave VAPID e a mesma para todos: identifica quem
   envia, nao quem recebe. */

const webpush = require("web-push");

const { VAPID_PUBLICA, VAPID_PRIVADA } = process.env;

if (!VAPID_PUBLICA || !VAPID_PRIVADA) {
  console.error("Faltam os secrets VAPID_PUBLICA ou VAPID_PRIVADA.");
  process.exit(1);
}

const NOMES = ["SUBSCRICAO", "SUBSCRICAO_2", "SUBSCRICAO_3", "SUBSCRICAO_4"];

const destinos = [];
for (const nome of NOMES) {
  const bruto = (process.env[nome] || "").trim();
  if (!bruto) continue;
  try {
    destinos.push({ nome, sub: JSON.parse(bruto) });
  } catch (erro) {
    console.error(`${nome}: nao e JSON valido. Copia outra vez o codigo na aplicacao.`);
  }
}

if (destinos.length === 0) {
  console.error("Nenhuma subscricao configurada. Falta pelo menos o secret SUBSCRICAO.");
  process.exit(1);
}

const horaEmLisboa = new Intl.DateTimeFormat("pt-PT", {
  timeZone: "Europe/Lisbon",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
}).format(new Date());

webpush.setVapidDetails("mailto:entretempos@exemplo.pt", VAPID_PUBLICA, VAPID_PRIVADA);

Promise.all(
  destinos.map(({ nome, sub }) =>
    webpush
      .sendNotification(sub, "")
      .then(() => {
        console.log(`${nome}: toque enviado.`);
        return true;
      })
      .catch((erro) => {
        if (erro.statusCode === 404 || erro.statusCode === 410) {
          console.error(
            `${nome}: a subscricao expirou. Subscreve outra vez na aplicacao desse telemovel e atualiza este secret.`
          );
        } else {
          console.error(`${nome}: falhou com ${erro.statusCode}.`, erro.body);
        }
        return false;
      })
  )
).then((resultados) => {
  const bons = resultados.filter(Boolean).length;
  console.log(`${bons} de ${destinos.length} entregues. Sao ${horaEmLisboa} em Lisboa.`);
  if (bons === 0) process.exit(1);
});
