import { snippetCompletion, Completion, CompletionContext, CompletionResult } from '@codemirror/autocomplete';
import { extensionManager } from '../../extensions/runtime/extensionManager';

export const jsSnippets: Completion[] = [
  snippetCompletion('console.log(${1:object});', {
    label: 'clg',
    detail: 'console.log(...)',
    type: 'snippet',
  }),
  snippetCompletion('console.error(${1:error});', {
    label: 'cerr',
    detail: 'console.error(...)',
    type: 'snippet',
  }),
  snippetCompletion('function ${1:name}(${2:params}) {\n\t${3}\n}', {
    label: 'fn',
    detail: 'Function statement',
    type: 'snippet',
  }),
  snippetCompletion('const ${1:name} = (${2:params}) => {\n\t${3}\n};', {
    label: 'afn',
    detail: 'Arrow function expression',
    type: 'snippet',
  }),
  snippetCompletion('if (${1:condition}) {\n\t${2}\n} else {\n\t${3}\n}', {
    label: 'ife',
    detail: 'If-Else statement',
    type: 'snippet',
  }),
  snippetCompletion('for (let ${1:i} = 0; ${1:i} < ${2:array}.length; ${1:i}++) {\n\t${3}\n}', {
    label: 'for',
    detail: 'For-loop',
    type: 'snippet',
  }),
  snippetCompletion('for (const ${1:item} of ${2:iterable}) {\n\t${3}\n}', {
    label: 'forof',
    detail: 'For-of loop',
    type: 'snippet',
  }),
  snippetCompletion('try {\n\t${1}\n} catch (${2:error}) {\n\tconsole.error(${2:error});\n}', {
    label: 'try',
    detail: 'Try-catch block',
    type: 'snippet',
  }),
  snippetCompletion('new Promise((${1:resolve}, ${2:reject}) => {\n\t${3}\n});', {
    label: 'prom',
    detail: 'New Promise constructor',
    type: 'snippet',
  }),
  snippetCompletion("import { ${1:items} } from '${2:module}';", {
    label: 'imp',
    detail: 'ESM Named Import',
    type: 'snippet',
  }),
  snippetCompletion("import ${1:defaultExport} from '${2:module}';", {
    label: 'impd',
    detail: 'ESM Default Import',
    type: 'snippet',
  }),
  snippetCompletion('export const ${1:name} = ${2:value};', {
    label: 'exp',
    detail: 'Named export',
    type: 'snippet',
  }),
  snippetCompletion('setTimeout(() => {\n\t${2}\n}, ${1:1000});', {
    label: 'timeout',
    detail: 'setTimeout callback',
    type: 'snippet',
  }),
  snippetCompletion('setInterval(() => {\n\t${2}\n}, ${1:1000});', {
    label: 'interval',
    detail: 'setInterval callback',
    type: 'snippet',
  }),
];

export const htmlSnippets: Completion[] = [
  snippetCompletion(
    '<!DOCTYPE html>\n<html lang="en">\n<head>\n\t<meta charset="UTF-8">\n\t<meta name="viewport" content="width=device-width, initial-scale=1.0">\n\t<title>${1:Document}</title>\n</head>\n<body>\n\t${2}\n</body>\n</html>',
    {
      label: 'html5',
      detail: 'HTML5 Boilerplate Template',
      type: 'snippet',
    }
  ),
  snippetCompletion('<div className="${1:className}">\n\t${2}\n</div>', {
    label: 'div',
    detail: 'div element',
    type: 'snippet',
  }),
  snippetCompletion('<button onClick={${1:handleClick}} className="${2:btn}">\n\t${3:Click Me}\n</button>', {
    label: 'btn',
    detail: 'button element',
    type: 'snippet',
  }),
  snippetCompletion('<a href="${1:url}" target="_blank" rel="noopener noreferrer">${2:Link}</a>', {
    label: 'a',
    detail: 'anchor link',
    type: 'snippet',
  }),
  snippetCompletion('<input type="${1:text}" placeholder="${2:placeholder}" value={${3:value}} onChange={${4:onChange}} />', {
    label: 'input',
    detail: 'input element',
    type: 'snippet',
  }),
];

export const cssSnippets: Completion[] = [
  snippetCompletion('display: flex;\nalign-items: center;\njustify-content: center;', {
    label: 'flexc',
    detail: 'Flex centered',
    type: 'snippet',
  }),
  snippetCompletion('display: grid;\ngrid-template-columns: repeat(${1:3}, 1fr);\ngap: ${2:16px};', {
    label: 'grid',
    detail: 'Grid 3 columns',
    type: 'snippet',
  }),
  snippetCompletion('box-shadow: 0 ${1:4px} ${2:12px} rgba(0, 0, 0, ${3:0.15});', {
    label: 'shadow',
    detail: 'Box shadow',
    type: 'snippet',
  }),
  snippetCompletion('@keyframes ${1:name} {\n\t0% {\n\t\t${2}\n\t}\n\t100% {\n\t\t${3}\n\t}\n}', {
    label: 'keyframes',
    detail: 'CSS @keyframes',
    type: 'snippet',
  }),
];

export const pythonSnippets: Completion[] = [
  // Functions & Async
  snippetCompletion('def ${1:func_name}(${2:params}):\n\t"""${3:Docstring}"""\n\t${4:pass}', {
    label: 'def',
    detail: 'Function definition',
    type: 'snippet',
  }),
  snippetCompletion('def ${1:func_name}(${2:arg}: ${3:str}) -> ${4:None}:\n\t"""${5:Docstring}"""\n\t${6:pass}', {
    label: 'deft',
    detail: 'Typed function with return hint',
    type: 'snippet',
  }),
  snippetCompletion('async def ${1:func_name}(${2:params}) -> ${3:None}:\n\t"""${4:Async docstring}"""\n\t${5:pass}', {
    label: 'adef',
    detail: 'Async function definition',
    type: 'snippet',
  }),
  snippetCompletion('lambda ${1:x}: ${2:x}', {
    label: 'lam',
    detail: 'Lambda expression',
    type: 'snippet',
  }),
  snippetCompletion('@property\ndef ${1:name}(self) -> ${2:Any}:\n\treturn self._${1:name}\n\n@${1:name}.setter\ndef ${1:name}(self, value: ${2:Any}) -> None:\n\tself._${1:name} = value', {
    label: 'prop',
    detail: '@property getter & setter',
    type: 'snippet',
  }),
  snippetCompletion('@classmethod\ndef ${1:from_dict}(cls, ${2:data}: dict) -> "${3:Self}":\n\t${4:pass}', {
    label: 'csm',
    detail: '@classmethod definition',
    type: 'snippet',
  }),
  snippetCompletion('@staticmethod\ndef ${1:helper}(${2:params}) -> ${3:None}:\n\t${4:pass}', {
    label: 'stm',
    detail: '@staticmethod definition',
    type: 'snippet',
  }),

  // Classes & Typing
  snippetCompletion('class ${1:ClassName}:\n\tdef __init__(self, ${2:params}):\n\t\tself.${3:param} = ${3:param}\n', {
    label: 'class',
    detail: 'Class definition',
    type: 'snippet',
  }),
  snippetCompletion('from dataclasses import dataclass\n\n@dataclass\nclass ${1:Model}:\n\t${2:name}: ${3:str}\n\t${4:id}: ${5:int} = ${6:0}\n', {
    label: 'dclass',
    detail: '@dataclass definition',
    type: 'snippet',
  }),
  snippetCompletion('from enum import Enum\n\nclass ${1:Status}(Enum):\n\t${2:PENDING} = "${3:pending}"\n\t${4:ACTIVE} = "${5:active}"\n', {
    label: 'enum',
    detail: 'Enum class definition',
    type: 'snippet',
  }),
  snippetCompletion('from typing import TypedDict\n\nclass ${1:Payload}(TypedDict):\n\t${2:id}: ${3:int}\n\t${4:name}: ${5:str}\n', {
    label: 'td',
    detail: 'TypedDict schema',
    type: 'snippet',
  }),
  snippetCompletion('from typing import Protocol\n\nclass ${1:SupportsClose}(Protocol):\n\tdef ${2:close}(self) -> ${3:None}: ...\n', {
    label: 'proto',
    detail: 'typing.Protocol interface',
    type: 'snippet',
  }),
  snippetCompletion('from abc import ABC, abstractmethod\n\nclass ${1:Base}(ABC):\n\t@abstractmethod\n\tdef ${2:run}(self) -> ${3:None}:\n\t\t...\n', {
    label: 'abc',
    detail: 'Abstract Base Class (ABC)',
    type: 'snippet',
  }),
  snippetCompletion('def __init__(self, ${1:params}) -> None:\n\t${2:pass}', {
    label: 'init',
    detail: '__init__ constructor',
    type: 'snippet',
  }),
  snippetCompletion('def __repr__(self) -> str:\n\treturn f"${1:ClassName}({self.${2:field}!r})"', {
    label: 'repr',
    detail: '__repr__ method',
    type: 'snippet',
  }),

  // Control Flow & Loops
  snippetCompletion("if __name__ == '__main__':\n\t${1:main()}", {
    label: 'main',
    detail: "if __name__ == '__main__'",
    type: 'snippet',
  }),
  snippetCompletion('if ${1:condition}:\n\t${2:pass}', {
    label: 'if',
    detail: 'if statement',
    type: 'snippet',
  }),
  snippetCompletion('if ${1:condition}:\n\t${2:pass}\nelse:\n\t${3:pass}', {
    label: 'ife',
    detail: 'if / else statement',
    type: 'snippet',
  }),
  snippetCompletion('if ${1:condition}:\n\t${2:pass}\nelif ${3:other}:\n\t${4:pass}\nelse:\n\t${5:pass}', {
    label: 'ifelif',
    detail: 'if / elif / else statement',
    type: 'snippet',
  }),
  snippetCompletion('for ${1:item} in ${2:iterable}:\n\t${3:pass}', {
    label: 'for',
    detail: 'for..in loop',
    type: 'snippet',
  }),
  snippetCompletion('for ${1:i} in range(${2:n}):\n\t${3:pass}', {
    label: 'forr',
    detail: 'for..in range() loop',
    type: 'snippet',
  }),
  snippetCompletion('for ${1:idx}, ${2:item} in enumerate(${3:iterable}):\n\t${4:pass}', {
    label: 'fore',
    detail: 'for..in enumerate() loop',
    type: 'snippet',
  }),
  snippetCompletion('while ${1:condition}:\n\t${2:pass}', {
    label: 'while',
    detail: 'while loop',
    type: 'snippet',
  }),
  snippetCompletion('match ${1:subject}:\n\tcase ${2:pattern}:\n\t\t${3:pass}\n\tcase _:\n\t\t${4:pass}', {
    label: 'match',
    detail: 'match / case statement (3.10+)',
    type: 'snippet',
  }),
  snippetCompletion('[${1:expr} for ${2:item} in ${3:iterable}]', {
    label: 'lcomp',
    detail: 'List comprehension',
    type: 'snippet',
  }),
  snippetCompletion('{${1:k}: ${2:v} for ${1:k}, ${2:v} in ${3:mapping}.items()}', {
    label: 'dcomp',
    detail: 'Dict comprehension',
    type: 'snippet',
  }),
  snippetCompletion('{${1:expr} for ${2:item} in ${3:iterable}}', {
    label: 'scomp',
    detail: 'Set comprehension',
    type: 'snippet',
  }),

  // Error Handling, Context Managers & I/O
  snippetCompletion('try:\n\t${1:pass}\nexcept ${2:Exception} as ${3:e}:\n\t${4:raise e}', {
    label: 'try',
    detail: 'Try-except block',
    type: 'snippet',
  }),
  snippetCompletion('try:\n\t${1:pass}\nexcept ${2:Exception} as ${3:e}:\n\t${4:print(e)}\nfinally:\n\t${5:pass}', {
    label: 'tryf',
    detail: 'Try-except-finally block',
    type: 'snippet',
  }),
  snippetCompletion('with ${1:context} as ${2:var}:\n\t${3:pass}', {
    label: 'with',
    detail: 'with context manager',
    type: 'snippet',
  }),
  snippetCompletion('with open("${1:path}", "${2:r}", encoding="utf-8") as ${3:f}:\n\t${4:content = f.read()}', {
    label: 'withopen',
    detail: 'with open() file block',
    type: 'snippet',
  }),
  snippetCompletion('with open("${1:data.json}", "r", encoding="utf-8") as ${2:f}:\n\t${3:data} = json.load(${2:f})', {
    label: 'jsonload',
    detail: 'Read JSON file',
    type: 'snippet',
  }),
  snippetCompletion('with open("${1:data.json}", "w", encoding="utf-8") as ${2:f}:\n\tjson.dump(${3:data}, ${2:f}, indent=2)', {
    label: 'jsondump',
    detail: 'Write JSON file',
    type: 'snippet',
  }),

  // Testing, Logging, CLI & Helpers
  snippetCompletion('def test_${1:behavior}():\n\t${2:assert True}', {
    label: 'test',
    detail: 'pytest test function',
    type: 'snippet',
  }),
  snippetCompletion('import pytest\n\n@pytest.fixture\ndef ${1:sample}():\n\t${2:return {}}', {
    label: 'fixture',
    detail: 'pytest fixture',
    type: 'snippet',
  }),
  snippetCompletion('@pytest.mark.parametrize("${1:value},${2:expected}", [\n\t(${3:1}, ${4:2}),\n])\ndef test_${5:case}(${1:value}, ${2:expected}):\n\tassert ${6:value} == ${2:expected}', {
    label: 'param',
    detail: 'pytest parametrize test',
    type: 'snippet',
  }),
  snippetCompletion('import logging\n\nlogger = logging.getLogger(__name__)', {
    label: 'log',
    detail: 'Module logger setup',
    type: 'snippet',
  }),
  snippetCompletion('import argparse\n\nparser = argparse.ArgumentParser(description="${1:CLI}")\nparser.add_argument("${2:--flag}", ${3:action="store_true"})\nargs = parser.parse_args()', {
    label: 'argp',
    detail: 'argparse CLI boilerplate',
    type: 'snippet',
  }),
  snippetCompletion('print(f"${1:value}={${1:value}}")', {
    label: 'pr',
    detail: 'f-string debug print',
    type: 'snippet',
  }),
  snippetCompletion('import ${1:module}', {
    label: 'imp',
    detail: 'import module',
    type: 'snippet',
  }),
  snippetCompletion('from ${1:module} import ${2:symbol}', {
    label: 'from',
    detail: 'from module import symbol',
    type: 'snippet',
  }),
];

export const rustSnippets: Completion[] = [
  snippetCompletion('fn main() {\n\t${1:println!("Hello, world!");}\n}', {
    label: 'main',
    detail: 'Rust main function',
    type: 'snippet',
  }),
  snippetCompletion('fn ${1:name}(${2:params}) -> ${3:()} {\n\t${4:todo!()}\n}', {
    label: 'fn',
    detail: 'Rust function',
    type: 'snippet',
  }),
  snippetCompletion('pub fn ${1:name}(${2:params}) -> ${3:()} {\n\t${4:todo!()}\n}', {
    label: 'pfn',
    detail: 'Public Rust function',
    type: 'snippet',
  }),
  snippetCompletion('async fn ${1:name}(${2:params}) -> ${3:Result<(), Box<dyn std::error::Error>>} {\n\t${4:Ok(())}\n}', {
    label: 'afn',
    detail: 'Async Rust function',
    type: 'snippet',
  }),
  snippetCompletion('#[derive(Debug, Clone)]\npub struct ${1:Name} {\n\t${2:field}: ${3:String},\n}', {
    label: 'struct',
    detail: 'Rust struct with derives',
    type: 'snippet',
  }),
  snippetCompletion('#[derive(Debug, Clone, PartialEq, Eq)]\npub enum ${1:Name} {\n\t${2:Variant1},\n\t${3:Variant2}(${4:String}),\n}', {
    label: 'enum',
    detail: 'Rust enum with derives',
    type: 'snippet',
  }),
  snippetCompletion('pub trait ${1:Name} {\n\tfn ${2:method}(&self)${3: -> ()};\n}', {
    label: 'trait',
    detail: 'Rust trait definition',
    type: 'snippet',
  }),
  snippetCompletion('impl ${1:Name} {\n\tpub fn new(${2:params}) -> Self {\n\t\tSelf {\n\t\t\t${3}\n\t\t}\n\t}\n}', {
    label: 'impl',
    detail: 'Rust impl block',
    type: 'snippet',
  }),
  snippetCompletion('impl ${1:Trait} for ${2:Type} {\n\t${3:todo!()}\n}', {
    label: 'impltrait',
    detail: 'Implement trait for type',
    type: 'snippet',
  }),
  snippetCompletion('match ${1:expression} {\n\t${2:pattern} => ${3:result},\n\t_ => ${4:default},\n}', {
    label: 'match',
    detail: 'Match expression',
    type: 'snippet',
  }),
  snippetCompletion('if let ${1:Some(val)} = ${2:expr} {\n\t${3}\n}', {
    label: 'iflet',
    detail: 'if let pattern binding',
    type: 'snippet',
  }),
  snippetCompletion('for ${1:item} in ${2:iter} {\n\t${3}\n}', {
    label: 'for',
    detail: 'for..in loop',
    type: 'snippet',
  }),
  snippetCompletion('println!("${1:{}}", ${2:val});', {
    label: 'pln',
    detail: 'println! macro',
    type: 'snippet',
  }),
  snippetCompletion('#[test]\nfn ${1:it_works}() {\n\t${2:assert_eq!(2 + 2, 4);}\n}', {
    label: 'test',
    detail: 'Rust unit test',
    type: 'snippet',
  }),
  snippetCompletion('#[cfg(test)]\nmod tests {\n\tuse super::*;\n\n\t#[test]\n\tfn ${1:it_works}() {\n\t\t${2:assert_eq!(2 + 2, 4);}\n\t}\n}', {
    label: 'tests',
    detail: 'Rust test module',
    type: 'snippet',
  }),
  snippetCompletion('#[derive(${1:Debug, Clone})]', {
    label: 'derive',
    detail: '#[derive(...)] attribute',
    type: 'snippet',
  }),
];

export const markdownSnippets: Completion[] = [
  snippetCompletion('| ${1:Header 1} | ${2:Header 2} |\n| --- | --- |\n| ${3:Value 1} | ${4:Value 2} |', {
    label: 'table',
    detail: 'Markdown table',
    type: 'snippet',
  }),
  snippetCompletion('[${1:title}](${2:url})', {
    label: 'link',
    detail: 'Markdown link',
    type: 'snippet',
  }),
  snippetCompletion('![${1:alt text}](${2:url})', {
    label: 'img',
    detail: 'Markdown image',
    type: 'snippet',
  }),
  snippetCompletion('```${1:language}\n${2:code}\n```', {
    label: 'code',
    detail: 'Fenced code block',
    type: 'snippet',
  }),
];

export const loremSnippets: Completion[] = [
  snippetCompletion(
    'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.',
    {
      label: 'lorem',
      detail: 'Lorem Ipsum Paragraph',
      type: 'text',
    }
  ),
  snippetCompletion(
    'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.',
    {
      label: 'lorem_s',
      detail: 'Lorem Ipsum Sentence',
      type: 'text',
    }
  ),
  snippetCompletion(
    '<p>Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.</p>',
    {
      label: 'lorem_p',
      detail: 'HTML <p> Lorem Paragraph',
      type: 'text',
    }
  ),
  snippetCompletion(
    '<li>Lorem ipsum dolor sit amet.</li>\n<li>Consectetur adipiscing elit.</li>\n<li>Sed do eiusmod tempor incididunt.</li>',
    {
      label: 'lorem_li',
      detail: 'HTML <li> Lorem List Items',
      type: 'text',
    }
  ),
  snippetCompletion(
    'Lorem ipsum dolor sit amet.',
    {
      label: 'lorem_w',
      detail: '5 Lorem Words',
      type: 'text',
    }
  ),
];

export function getCustomSnippetSource(languageName: string) {
  const lang = languageName.toLowerCase();

  return (context: CompletionContext): CompletionResult | null => {
    const word = context.matchBefore(/[@\w$-]*/);
    if (!word || (word.from === word.to && !context.explicit)) return null;

    let options: Completion[] = [];

    if (lang.includes('javascript') || lang.includes('typescript') || lang.endsWith('.js') || lang.endsWith('.ts') || lang.endsWith('.jsx') || lang.endsWith('.tsx')) {
      options = jsSnippets;
    } else if (lang.includes('html') || lang.endsWith('.html')) {
      options = htmlSnippets;
    } else if (lang.includes('css') || lang.endsWith('.css')) {
      options = cssSnippets;
    } else if (lang.includes('python') || lang.endsWith('.py') || lang.endsWith('.pyi')) {
      options = pythonSnippets;
    } else if (lang.includes('rust') || lang.endsWith('.rs')) {
      options = rustSnippets;
    } else if (lang.includes('markdown') || lang.endsWith('.md')) {
      options = markdownSnippets;
    }

    if (options.length === 0) {
      options = loremSnippets;
    } else {
      options = [...options, ...loremSnippets];
    }

    // Include snippets contributed by active extensions (e.g. Bootstrap 5 & Font Awesome)
    try {
      const extensionSnippets = extensionManager.getActiveSnippets(lang);
      if (extensionSnippets.length > 0) {
        options = [...options, ...extensionSnippets];
      }
    } catch {
      // Ignore if extension manager is initializing
    }

    return {
      from: word.from,
      options,
      validFor: /^[@\w$-]*$/,
    };
  };
}
