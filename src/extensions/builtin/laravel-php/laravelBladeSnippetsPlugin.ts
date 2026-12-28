import { CompletionContext, CompletionResult, snippet } from '@codemirror/autocomplete';

export interface BladeSnippetItem {
  prefix: string;
  label: string;
  detail: string;
  template: string;
  description: string;
}

export const BLADE_SNIPPETS: BladeSnippetItem[] = [
  // --- LAYOUT & INHERITANCE ---
  {
    prefix: '@extends',
    label: '@extends',
    detail: "@extends('layout')",
    template: "@extends('${1:layouts.app}')",
    description: 'Extends a parent layout template',
  },
  {
    prefix: '@section',
    label: '@section',
    detail: "@section('name') ... @endsection",
    template: "@section('${1:content}')\n  ${0}\n@endsection",
    description: 'Defines a template section block',
  },
  {
    prefix: '@yield',
    label: '@yield',
    detail: "@yield('section')",
    template: "@yield('${1:content}')",
    description: 'Outputs content of given section',
  },
  {
    prefix: '@parent',
    label: '@parent',
    detail: '@parent',
    template: '@parent',
    description: 'Preserves and appends parent section content',
  },
  {
    prefix: '@show',
    label: '@show',
    detail: '@show',
    template: '@show',
    description: 'Ends and immediately yields a section',
  },
  {
    prefix: '@include',
    label: '@include',
    detail: "@include('view.name')",
    template: "@include('${1:partials.header}')",
    description: 'Includes a sub-view within current template',
  },
  {
    prefix: '@includeIf',
    label: '@includeIf',
    detail: "@includeIf('view.name')",
    template: "@includeIf('${1:partials.header}', [${2}])",
    description: 'Includes a view only if it exists',
  },
  {
    prefix: '@includeWhen',
    label: '@includeWhen',
    detail: "@includeWhen($cond, 'view.name')",
    template: "@includeWhen(${1:$condition}, '${2:partials.banner}', [${3}])",
    description: 'Includes a view when condition is true',
  },
  {
    prefix: '@includeUnless',
    label: '@includeUnless',
    detail: "@includeUnless($cond, 'view.name')",
    template: "@includeUnless(${1:$condition}, '${2:partials.banner}', [${3}])",
    description: 'Includes a view unless condition is true',
  },
  {
    prefix: '@includeFirst',
    label: '@includeFirst',
    detail: "@includeFirst(['custom', 'default'])",
    template: "@includeFirst(['${1:custom.view}', '${2:default.view}'])",
    description: 'Includes the first existing view from the array',
  },
  {
    prefix: '@each',
    label: '@each',
    detail: "@each('view', $items, 'item', 'empty')",
    template: "@each('${1:view.name}', ${2:$items}, '${3:item}', '${4:view.empty}')",
    description: 'Renders a view for each item with empty fallback',
  },
  {
    prefix: '@fragment',
    label: '@fragment',
    detail: "@fragment('name') ... @endfragment",
    template: "@fragment('${1:name}')\n  ${0}\n@endfragment",
    description: 'Defines a renderable template fragment',
  },
  // --- CONTROL FLOW ---
  {
    prefix: '@if',
    label: '@if',
    detail: '@if (cond) ... @endif',
    template: '@if (${1:$condition})\n  ${0}\n@endif',
    description: 'Conditional if block',
  },
  {
    prefix: '@ifelse',
    label: '@ifelse',
    detail: '@if ... @else ... @endif',
    template: '@if (${1:$condition})\n  ${2}\n@else\n  ${0}\n@endif',
    description: 'Conditional if / else block',
  },
  {
    prefix: '@unless',
    label: '@unless',
    detail: '@unless (cond) ... @endunless',
    template: '@unless (${1:$condition})\n  ${0}\n@endunless',
    description: 'Inverse conditional block',
  },
  {
    prefix: '@isset',
    label: '@isset',
    detail: '@isset($var) ... @endisset',
    template: '@isset(${1:$variable})\n  ${0}\n@endisset',
    description: 'Renders block if variable is set',
  },
  {
    prefix: '@empty',
    label: '@empty',
    detail: '@empty($var) ... @endempty',
    template: '@empty(${1:$variable})\n  ${0}\n@endempty',
    description: 'Renders block if variable is empty',
  },
  {
    prefix: '@switch',
    label: '@switch',
    detail: '@switch($x) @case(...) @endswitch',
    template: "@switch(${1:$value})\n  @case(${2:'a'})\n    ${3}\n    @break\n  @default\n    ${0}\n@endswitch",
    description: 'Switch / case conditional block',
  },
  // --- LOOPS ---
  {
    prefix: '@foreach',
    label: '@foreach',
    detail: '@foreach ($items as $item) ... @endforeach',
    template: '@foreach (${1:$items} as ${2:$item})\n  ${0}\n@endforeach',
    description: 'Iterates over an array or Collection',
  },
  {
    prefix: '@forelse',
    label: '@forelse',
    detail: '@forelse ... @empty ... @endforelse',
    template: '@forelse (${1:$items} as ${2:$item})\n  ${3}\n@empty\n  ${0:No items found.}\n@endforelse',
    description: 'Foreach loop with empty fallback block',
  },
  {
    prefix: '@for',
    label: '@for',
    detail: '@for ($i = 0; $i < n; $i++) ... @endfor',
    template: '@for (${1:$i} = 0; ${1:$i} < ${2:10}; ${1:$i}++)\n  ${0}\n@endfor',
    description: 'Numeric for loop',
  },
  {
    prefix: '@while',
    label: '@while',
    detail: '@while (cond) ... @endwhile',
    template: '@while (${1:$condition})\n  ${0}\n@endwhile',
    description: 'While loop block',
  },
  // --- COMPONENTS, STACKS & PHP ---
  {
    prefix: '@component',
    label: '@component',
    detail: "@component('component') ... @endcomponent",
    template: "@component('${1:component}')\n  ${0}\n@endcomponent",
    description: 'Renders a component block',
  },
  {
    prefix: '@slot',
    label: '@slot',
    detail: "@slot('name') ... @endslot",
    template: "@slot('${1:name}')\n  ${0}\n@endslot",
    description: 'Slot injection into a component',
  },
  {
    prefix: '@props',
    label: '@props',
    detail: "@props(['prop' => 'default'])",
    template: "@props([\n  '${1:variant}' => '${2:primary}',\n])",
    description: 'Declares Blade component props and defaults',
  },
  {
    prefix: '@aware',
    label: '@aware',
    detail: "@aware(['prop'])",
    template: "@aware([\n  '${1:color}' => '${2:gray}',\n])",
    description: 'Accesses props from parent Blade component',
  },
  {
    prefix: '@push',
    label: '@push',
    detail: "@push('scripts') ... @endpush",
    template: "@push('${1:scripts}')\n  ${0}\n@endpush",
    description: 'Pushes content to a named stack',
  },
  {
    prefix: '@pushOnce',
    label: '@pushOnce',
    detail: "@pushOnce('scripts') ... @endpushOnce",
    template: "@pushOnce('${1:scripts}')\n  ${0}\n@endpushOnce",
    description: 'Pushes content once per rendering cycle',
  },
  {
    prefix: '@prepend',
    label: '@prepend',
    detail: "@prepend('scripts') ... @endprepend",
    template: "@prepend('${1:scripts}')\n  ${0}\n@endprepend",
    description: 'Prepends content to a named stack',
  },
  {
    prefix: '@stack',
    label: '@stack',
    detail: "@stack('scripts')",
    template: "@stack('${1:scripts}')",
    description: 'Renders a named stack content',
  },
  {
    prefix: '@php',
    label: '@php',
    detail: '@php ... @endphp',
    template: '@php\n  ${0}\n@endphp',
    description: 'Raw PHP block inside Blade',
  },
  {
    prefix: '@use',
    label: '@use',
    detail: "@use('App\\Models\\User')",
    template: "@use('${1:App\\Models\\User}')",
    description: 'Imports a PHP class or namespace in Blade',
  },
  {
    prefix: '@inject',
    label: '@inject',
    detail: "@inject('svc', 'App\\Services\\Svc')",
    template: "@inject('${1:service}', '${2:App\\Services\\ExampleService}')",
    description: 'Injects a service from Laravel container',
  },
  {
    prefix: '@json',
    label: '@json',
    detail: '@json($data)',
    template: '@json(${1:$data})',
    description: 'Safely renders PHP array/object as JSON',
  },
  {
    prefix: '@once',
    label: '@once',
    detail: '@once ... @endonce',
    template: '@once\n  ${0}\n@endonce',
    description: 'Evaluates content only once per request',
  },
  {
    prefix: '@verbatim',
    label: '@verbatim',
    detail: '@verbatim ... @endverbatim',
    template: '@verbatim\n  ${0}\n@endverbatim',
    description: 'Disables Blade parsing for JS templates',
  },
  // --- AUTH, AUTHORIZATION & ENVIRONMENT ---
  {
    prefix: '@auth',
    label: '@auth',
    detail: '@auth ... @endauth',
    template: '@auth\n  ${0}\n@endauth',
    description: 'Renders content only for authenticated users',
  },
  {
    prefix: '@guest',
    label: '@guest',
    detail: '@guest ... @endguest',
    template: '@guest\n  ${0}\n@endguest',
    description: 'Renders content only for guest/unauthenticated visitors',
  },
  {
    prefix: '@can',
    label: '@can',
    detail: "@can('ability') ... @endcan",
    template: "@can('${1:ability}')\n  ${0}\n@endcan",
    description: 'Authorization gate check',
  },
  {
    prefix: '@cannot',
    label: '@cannot',
    detail: "@cannot('ability') ... @endcannot",
    template: "@cannot('${1:ability}')\n  ${0}\n@endcannot",
    description: 'Inverse authorization gate check',
  },
  {
    prefix: '@canany',
    label: '@canany',
    detail: "@canany(['edit', 'delete']) ... @endcanany",
    template: "@canany(['${1:edit}', '${2:delete}'])\n  ${0}\n@endcanany",
    description: 'Checks if user has any listed ability',
  },
  {
    prefix: '@env',
    label: '@env',
    detail: "@env('local') ... @endenv",
    template: "@env('${1:local}')\n  ${0}\n@endenv",
    description: 'Checks current application environment',
  },
  {
    prefix: '@production',
    label: '@production',
    detail: '@production ... @endproduction',
    template: '@production\n  ${0}\n@endproduction',
    description: 'Renders only in production environment',
  },
  {
    prefix: '@session',
    label: '@session',
    detail: "@session('status') ... @endsession",
    template: "@session('${1:status}')\n  <div class=\"alert alert-success\">{{ $value }}</div>\n@endsession",
    description: 'Renders block when session key exists',
  },
  // --- FORMS, ATTRIBUTES & SECURITY ---
  {
    prefix: '@error',
    label: '@error',
    detail: "@error('field') ... @enderror",
    template: "@error('${1:field}')\n  <div class=\"alert alert-danger\">{{ $message }}</div>\n@enderror",
    description: 'Validation error feedback block',
  },
  {
    prefix: '@csrf',
    label: '@csrf',
    detail: '@csrf',
    template: '@csrf',
    description: 'Generates hidden CSRF input token for forms',
  },
  {
    prefix: '@method',
    label: '@method',
    detail: "@method('PUT')",
    template: "@method('${1:PUT}')",
    description: 'Generates hidden HTTP method spoofing input',
  },
  {
    prefix: '@class',
    label: '@class',
    detail: "@class(['active' => $cond])",
    template: "@class([\n  '${1:p-4}' => true,\n  '${2:active}' => ${3:$isActive},\n])",
    description: 'Conditionally compiles CSS class string',
  },
  {
    prefix: '@style',
    label: '@style',
    detail: "@style(['color: red' => $cond])",
    template: "@style([\n  '${1:color: red}' => ${2:$hasError},\n])",
    description: 'Conditionally compiles inline style string',
  },
  {
    prefix: '@checked',
    label: '@checked',
    detail: '@checked($cond)',
    template: '@checked(${1:$isActive})',
    description: 'Conditionally renders checked attribute',
  },
  {
    prefix: '@selected',
    label: '@selected',
    detail: '@selected($cond)',
    template: '@selected(${1:$isSelected})',
    description: 'Conditionally renders selected attribute',
  },
  {
    prefix: '@disabled',
    label: '@disabled',
    detail: '@disabled($cond)',
    template: '@disabled(${1:$isDisabled})',
    description: 'Conditionally renders disabled attribute',
  },
  {
    prefix: '@readonly',
    label: '@readonly',
    detail: '@readonly($cond)',
    template: '@readonly(${1:$isReadOnly})',
    description: 'Conditionally renders readonly attribute',
  },
  {
    prefix: '@required',
    label: '@required',
    detail: '@required($cond)',
    template: '@required(${1:$isRequired})',
    description: 'Conditionally renders required attribute',
  },
  // --- LIVEWIRE & VITE ---
  {
    prefix: '@livewire',
    label: '@livewire',
    detail: "@livewire('component')",
    template: "@livewire('${1:component}')",
    description: 'Renders a Livewire dynamic component',
  },
  {
    prefix: '@entangle',
    label: '@entangle',
    detail: "@entangle('property')",
    template: "@entangle('${1:property}')",
    description: 'Entangles a Livewire property with Alpine.js',
  },
  {
    prefix: '@persist',
    label: '@persist',
    detail: "@persist('name') ... @endpersist",
    template: "@persist('${1:name}')\n  ${0}\n@endpersist",
    description: 'Persists DOM element across Livewire navigation',
  },
  {
    prefix: '@teleport',
    label: '@teleport',
    detail: "@teleport('body') ... @endteleport",
    template: "@teleport('${1:body}')\n  ${0}\n@endteleport",
    description: 'Teleports markup to a CSS selector target',
  },
  {
    prefix: '@vite',
    label: '@vite',
    detail: "@vite(['resources/css/app.css', 'resources/js/app.js'])",
    template: "@vite(['resources/css/app.css', 'resources/js/app.js'])",
    description: 'Injects Vite asset bundler tags into head',
  },
  // --- DEBUG & COMMENT ---
  {
    prefix: '@dd',
    label: '@dd',
    detail: '@dd($variable)',
    template: '@dd(${1:$variable})',
    description: 'Dumps variable and halts execution',
  },
  {
    prefix: '@dump',
    label: '@dump',
    detail: '@dump($variable)',
    template: '@dump(${1:$variable})',
    description: 'Dumps variable without halting execution',
  },
  {
    prefix: '{{--',
    label: '{{--',
    detail: '{{-- comment --}}',
    template: '{{-- ${1:comment} --}}',
    description: 'Hidden Blade comment excluded from rendered HTML',
  },
  // --- PRACTICAL BLADE SCAFFOLDS ---
  {
    prefix: 'b-layout',
    label: 'b-layout',
    detail: 'Blade HTML5 App Layout',
    template:
      "<!DOCTYPE html>\n<html lang=\"{{ str_replace('_', '-', app()->getLocale()) }}\">\n<head>\n  <meta charset=\"utf-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n  <title>@yield('title', config('app.name'))</title>\n  @vite(['resources/css/app.css', 'resources/js/app.js'])\n  @stack('styles')\n</head>\n<body>\n  @yield('content')\n  @stack('scripts')\n</body>\n</html>",
    description: 'Full HTML5 Blade layout with @vite, @yield, and @stack',
  },
  {
    prefix: 'b-form',
    label: 'b-form',
    detail: 'Blade POST Form with @csrf',
    template:
      "<form action=\"{{ route('${1:items.store}') }}\" method=\"POST\">\n  @csrf\n  ${0}\n  <button type=\"submit\">${2:Submit}</button>\n</form>",
    description: 'HTML form prefilled with route() and @csrf token',
  },
  {
    prefix: 'b-input',
    label: 'b-input',
    detail: 'Blade Input with old() & @error',
    template:
      "<div class=\"mb-3\">\n  <label for=\"${1:name}\" class=\"form-label\">${2:Label}</label>\n  <input type=\"${3:text}\" id=\"${1:name}\" name=\"${1:name}\" value=\"{{ old('${1:name}') }}\" class=\"form-control @error('${1:name}') is-invalid @enderror\">\n  @error('${1:name}')\n    <div class=\"invalid-feedback\">{{ $message }}</div>\n  @enderror\n</div>",
    description: 'Accessible form input with validation feedback',
  },
  {
    prefix: 'b-card',
    label: 'b-card',
    detail: 'Blade Card Component',
    template:
      "<div class=\"card\">\n  <div class=\"card-header\">${1:Title}</div>\n  <div class=\"card-body\">\n    ${0}\n  </div>\n</div>",
    description: 'Reusable card container markup',
  },
  {
    prefix: 'b-alert',
    label: 'b-alert',
    detail: 'Blade Flash Alert Banner',
    template:
      "@if (session('${1:success}'))\n  <div class=\"alert alert-${2:success}\" role=\"alert\">\n    {{ session('${1:success}') }}\n  </div>\n@endif",
    description: 'Session flash alert banner',
  },
  {
    prefix: 'b-table',
    label: 'b-table',
    detail: 'Blade Table with @forelse',
    template:
      "<table class=\"table\">\n  <thead>\n    <tr>\n      <th>${1:Name}</th>\n    </tr>\n  </thead>\n  <tbody>\n    @forelse (${2:$items} as ${3:$item})\n      <tr>\n        <td>{{ ${3:$item}->${4:name} }}</td>\n      </tr>\n    @empty\n      <tr>\n        <td colspan=\"1\">${5:No records found.}</td>\n      </tr>\n    @endforelse\n  </tbody>\n</table>",
    description: 'Data table with empty fallback state',
  },
];

export function searchBladeSnippets(prefix = ''): BladeSnippetItem[] {
  const norm = prefix.toLowerCase();
  if (!norm) return BLADE_SNIPPETS;
  return BLADE_SNIPPETS.filter(
    (s) => s.prefix.toLowerCase().startsWith(norm) || s.label.toLowerCase().includes(norm)
  );
}

/**
 * CodeMirror 6 autocompletion source for Blade directives and scaffolds.
 */
export function createBladeDirectivesCompletionSource() {
  return (context: CompletionContext): CompletionResult | null => {
    const word = context.matchBefore(/@[a-zA-Z0-9_-]*|\{\{--?|\bb-[a-zA-Z0-9_-]*/);
    if (!word || (word.from === word.to && !context.explicit)) return null;

    const matches = searchBladeSnippets(word.text);
    if (matches.length === 0) return null;

    return {
      from: word.from,
      options: matches.map((s) => ({
        label: s.label,
        type: s.prefix.startsWith('@') ? 'keyword' : 'snippet',
        detail: s.detail,
        info: s.description,
        apply: snippet(s.template),
        boost: 5,
      })),
    };
  };
}
