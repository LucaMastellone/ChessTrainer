param([Parameter(Mandatory=$true)][ValidatePattern('^[a-p]{32}$')][string]$ExtensionId)
$ErrorActionPreference='Stop'
$runtime=Join-Path $PSScriptRoot 'runtime\ollama.exe'
if(-not (Test-Path -LiteralPath $runtime)){throw 'Ollama non è stato ancora preparato nella cartella runtime.'}
$env:OLLAMA_ORIGINS="chrome-extension://$ExtensionId"
$env:OLLAMA_HOST='127.0.0.1:11434'
$env:OLLAMA_MODELS=Join-Path $PSScriptRoot 'models'
if(Get-NetTCPConnection -LocalPort 11434 -State Listen -ErrorAction SilentlyContinue){throw 'La porta 11434 è già occupata: chiudi eventuali istanze di Ollama prima di avviare questa versione.'}
& $runtime serve
