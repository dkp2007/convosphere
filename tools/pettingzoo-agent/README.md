# ConvoCade PettingZoo Agent

This optional local service lets the web UI ask PettingZoo Classic environments for legal move masks before choosing CPU moves.
Tic-Tac-Toe and Connect 4 use native PettingZoo masks when the package is installed. The rest of ConvoCade uses the same agent endpoint for lightweight strategy choices, so every game has one computer-player path with browser fallbacks.

```powershell
python -m pip install -r tools\pettingzoo-agent\requirements.txt
python tools\pettingzoo-agent\server.py
```

The React app calls `http://127.0.0.1:8765` by default. Override it with:

```powershell
$env:VITE_PETTINGZOO_AGENT_URL="http://127.0.0.1:8765"
npm run dev
```

If the service is not running, ConvoCade falls back to the built-in browser CPU rules.
