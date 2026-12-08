'use strict';

// Empaqueta widget/src/ en un único script autocontenido, sin dependencias.
// Uso: node widget/build.js

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const SRC = path.join(__dirname, 'src');
const OUTPUTS = [
  path.join(__dirname, 'widget.js'),
  path.join(__dirname, '..', 'backend', 'public', 'widget.js'),
];

// Recorre los require('./x') desde el punto de entrada.
function collect(name, modules = new Map()) {
  if (modules.has(name)) return modules;

  const file = path.join(SRC, `${name}.js`);
  const code = fs
    .readFileSync(file, 'utf8')
    .replace(/\r\n/g, '\n')
    .replace(/^'use strict';\n+/, '')
    .trimEnd();
  modules.set(name, code);

  for (const [, dependency] of code.matchAll(/\brequire\('\.\/([\w-]+)'\)/g)) {
    collect(dependency, modules);
  }
  return modules;
}

function bundle() {
  // Sin re-indentar: así los template literals (el CSS) quedan intactos.
  const definitions = [...collect('index')]
    .map(
      ([name, code]) =>
        `'./${name}': function (module, exports, require) {\n${code}\n},`,
    )
    .join('\n\n');

  return `/* AtlasIA widget — archivo generado desde widget/src/. No editar a mano.
   Recompilar con: node widget/build.js */
(function () {
'use strict';

var modules = {
${definitions}
};

var cache = {};

function require(id) {
  if (!cache[id]) {
    cache[id] = { exports: {} };
    modules[id](cache[id], cache[id].exports, require);
  }
  return cache[id].exports;
}

require('./index');
})();
`;
}

const output = bundle();
// Falla antes de escribir si el resultado tiene un error de sintaxis.
new vm.Script(output, { filename: 'widget.js' });

for (const file of OUTPUTS) {
  fs.writeFileSync(file, output);
  console.log(`✓ ${path.relative(process.cwd(), file)}`);
}
