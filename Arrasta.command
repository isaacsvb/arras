#!/bin/bash
# Arrasta AI — atalho clicável para macOS.
# Dê um duplo clique neste arquivo para ligar o servidor e abrir o editor no navegador.
# Para desligar, feche esta janela do Terminal (ou aperte Control + C).

# Vai para a pasta onde este arquivo está (funciona em qualquer lugar que você salve o projeto).
cd "$(dirname "$0")" || exit 1

clear
echo "──────────────────────────────────────────"
echo "   Arrasta AI — iniciando no seu Mac"
echo "──────────────────────────────────────────"
echo ""

# Confere o Node.js.
if ! command -v node >/dev/null 2>&1; then
  echo "❌ Node.js não encontrado. Instale a versão LTS em https://nodejs.org e tente de novo."
  echo ""
  echo "Pode fechar esta janela."
  exit 1
fi

# Primeira vez? Instala e prepara (só acontece se ainda não foi feito).
if [ ! -d "node_modules" ] || [ ! -d ".next" ]; then
  echo "Preparando pela primeira vez (isso leva alguns minutos)…"
  echo ""
  npm run setup || { echo ""; echo "❌ A preparação falhou. Veja a mensagem acima."; echo "Pode fechar esta janela."; exit 1; }
  echo ""
fi

# Abre o navegador assim que o servidor estiver de pé.
( sleep 4; open "http://localhost:3737" ) &

echo "✅ Abrindo o Arrasta em http://localhost:3737"
echo ""
echo "   >> Para DESLIGAR: feche esta janela do Terminal. <<"
echo ""

# Liga o servidor (mantém a janela aberta enquanto o app roda).
npm start
