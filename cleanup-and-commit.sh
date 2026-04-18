#!/bin/bash
set -e

echo "🧹 Limpiando archivos duplicados y temporales..."
rm -rf src/components/village/office
find src/components/village -name "sed*" -type f -delete
rm -f transform.sh finish.sh

echo "📊 Estado actual:"
git status --short | head -30

echo ""
echo "✅ Listo para commit. Ejecuta:"
echo ""
echo "git add -A"
echo 'git commit -m "refactor: complete office → village transformation

- Renamed components/office → components/village  
- Renamed OfficeMap → VillageMap, OfficeSimulation → VillageSimulation
- Renamed officeStore → villageStore with VillageStore interface
- Updated all imports and references throughout codebase
- Updated README and package.json to Village Life branding
- Preserved village agent architecture and game logic

Implements village-life transformation per OpenSpec design docs"'
echo ""
echo "git push -u origin feature/village-life"
