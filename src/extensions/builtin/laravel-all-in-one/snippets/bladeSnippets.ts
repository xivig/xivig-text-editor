import { snippetCompletion, Completion } from '@codemirror/autocomplete';

export const bladeSnippets: Completion[] = [
  // --- LAYOUT DIRECTIVES ---
  snippetCompletion("@extends('${1:layouts.app}')", {
    label: '@extends',
    detail: 'Blade: Extend Layout Template',
    info: 'Specify which layout template this view should inherit.',
    type: 'snippet',
  }),
  snippetCompletion("@section('${1:content}')\n\t${2}\n@endsection", {
    label: '@section',
    detail: 'Blade: Section Block',
    info: 'Define a named content section to inject into a parent layout.',
    type: 'snippet',
  }),
  snippetCompletion("@section('${1:title}', '${2:Page Title}')", {
    label: '@section-inline',
    detail: 'Blade: Inline Short Section',
    info: 'Define a single-line section passing a literal value (e.g. page title).',
    type: 'snippet',
  }),
  snippetCompletion("@yield('${1:content}')", {
    label: '@yield',
    detail: 'Blade: Yield Section Placeholder',
    info: 'Display the contents of a given section defined in child views.',
    type: 'snippet',
  }),
  snippetCompletion('@parent', {
    label: '@parent',
    detail: 'Blade: Append Parent Section Content',
    info: 'Preserve and append to the parent layout section content.',
    type: 'snippet',
  }),
  snippetCompletion('@show', {
    label: '@show',
    detail: 'Blade: End and Immediately Yield Section',
    type: 'snippet',
  }),
  snippetCompletion("@hasSection('${1:navigation}')\n\t${2}\n@endif", {
    label: '@hasSection',
    detail: 'Blade: Check If Section Has Content',
    type: 'snippet',
  }),
  snippetCompletion("@sectionMissing('${1:navigation}')\n\t${2}\n@endif", {
    label: '@sectionMissing',
    detail: 'Blade: Check If Section Is Missing',
    type: 'snippet',
  }),
  snippetCompletion("@include('${1:partials.header}', [${2}])", {
    label: '@include',
    detail: 'Blade: Include Partial View',
    info: 'Include a Blade partial view and optionally pass variables.',
    type: 'snippet',
  }),
  snippetCompletion("@includeIf('${1:partials.header}', [${2}])", {
    label: '@includeIf',
    detail: 'Blade: Include View If Exists',
    type: 'snippet',
  }),
  snippetCompletion("@includeWhen(${1:$boolean}, '${2:partials.banner}', [${3}])", {
    label: '@includeWhen',
    detail: 'Blade: Include View When Condition Is True',
    type: 'snippet',
  }),
  snippetCompletion("@includeUnless(${1:$boolean}, '${2:partials.banner}', [${3}])", {
    label: '@includeUnless',
    detail: 'Blade: Include View Unless Condition Is True',
    type: 'snippet',
  }),
  snippetCompletion("@includeFirst(['${1:custom.view}', '${2:default.view}'], [${3}])", {
    label: '@includeFirst',
    detail: 'Blade: Include First Existing View',
    type: 'snippet',
  }),
  snippetCompletion("@each('${1:view.name}', ${2:$items}, '${3:item}', '${4:view.empty}')", {
    label: '@each',
    detail: 'Blade: Render View For Each Item',
    type: 'snippet',
  }),
  snippetCompletion("@fragment('${1:name}')\n\t${2}\n@endfragment", {
    label: '@fragment',
    detail: 'Blade: Template Fragment (HTMX/Turbo)',
    info: 'Define a named template fragment that can be rendered independently.',
    type: 'snippet',
  }),

  // --- CONTROL STRUCTURES ---
  snippetCompletion('@if (${1:condition})\n\t${2}\n@endif', {
    label: '@if',
    detail: 'Blade: If Conditional Statement',
    type: 'snippet',
  }),
  snippetCompletion('@if (${1:condition})\n\t${2}\n@else\n\t${3}\n@endif', {
    label: '@ifelse',
    detail: 'Blade: If / Else Statement',
    type: 'snippet',
  }),
  snippetCompletion('@if (${1:condition})\n\t${2}\n@elseif (${3:other})\n\t${4}\n@else\n\t${5}\n@endif', {
    label: '@ifelseif',
    detail: 'Blade: If / Elseif / Else Statement',
    type: 'snippet',
  }),
  snippetCompletion('@else', {
    label: '@else',
    detail: 'Blade: Else Branch',
    type: 'snippet',
  }),
  snippetCompletion('@elseif (${1:condition})\n\t${2}', {
    label: '@elseif',
    detail: 'Blade: Elseif Condition',
    type: 'snippet',
  }),
  snippetCompletion('@unless (${1:condition})\n\t${2}\n@endunless', {
    label: '@unless',
    detail: 'Blade: Unless (Inverse If) Statement',
    type: 'snippet',
  }),
  snippetCompletion('@isset(${1:$records})\n\t${2}\n@endisset', {
    label: '@isset',
    detail: 'Blade: Check Variable Isset',
    type: 'snippet',
  }),
  snippetCompletion('@empty(${1:$records})\n\t${2}\n@endempty', {
    label: '@empty',
    detail: 'Blade: Check Empty Variable',
    type: 'snippet',
  }),
  snippetCompletion("@switch(${1:$type})\n\t@case(${2:'value'})\n\t\t${3}\n\t\t@break\n\t@default\n\t\t${4}\n@endswitch", {
    label: '@switch',
    detail: 'Blade: Switch / Case Block',
    type: 'snippet',
  }),
  snippetCompletion("@case(${1:'value'})\n\t${2}\n\t@break", {
    label: '@case',
    detail: 'Blade: Switch Case Branch',
    type: 'snippet',
  }),

  // --- AUTHENTICATION, AUTHORIZATION & ENVIRONMENT ---
  snippetCompletion('@auth\n\t${1}\n@endauth', {
    label: '@auth',
    detail: 'Blade: Authenticated User Block',
    info: 'Conditionally render content for authenticated users.',
    type: 'snippet',
  }),
  snippetCompletion("@auth('${1:admin}')\n\t${2}\n@endauth", {
    label: '@auth-guard',
    detail: 'Blade: Authenticated Guard Block',
    type: 'snippet',
  }),
  snippetCompletion('@guest\n\t${1}\n@endguest', {
    label: '@guest',
    detail: 'Blade: Guest / Unauthenticated User Block',
    info: 'Conditionally render content for unauthenticated guests.',
    type: 'snippet',
  }),
  snippetCompletion("@can('${1:ability}', ${2:$model})\n\t${3}\n@endcan", {
    label: '@can',
    detail: 'Blade: Authorization Can Check',
    type: 'snippet',
  }),
  snippetCompletion("@cannot('${1:ability}', ${2:$model})\n\t${3}\n@endcannot", {
    label: '@cannot',
    detail: 'Blade: Authorization Cannot Check',
    type: 'snippet',
  }),
  snippetCompletion("@canany(['${1:edit}', '${2:delete}'], ${3:$model})\n\t${4}\n@endcanany", {
    label: '@canany',
    detail: 'Blade: Authorization Canany Check',
    type: 'snippet',
  }),
  snippetCompletion("@env('${1:local}')\n\t${2}\n@endenv", {
    label: '@env',
    detail: 'Blade: Application Environment Check',
    type: 'snippet',
  }),
  snippetCompletion('@production\n\t${1}\n@endproduction', {
    label: '@production',
    detail: 'Blade: Production Environment Only',
    type: 'snippet',
  }),
  snippetCompletion("@session('${1:status}')\n\t<div class=\"alert alert-success\">{{ $value }}</div>\n@endsession", {
    label: '@session',
    detail: 'Blade: Session Flash Message Block',
    type: 'snippet',
  }),
  snippetCompletion("@context('${1:key}')\n\t{{ $value }}\n@endcontext", {
    label: '@context',
    detail: 'Blade: Context Value Check (Laravel 11+)',
    type: 'snippet',
  }),

  // --- LOOPS ---
  snippetCompletion('@foreach (${1:$items} as ${2:$item})\n\t${3}\n@endforeach', {
    label: '@foreach',
    detail: 'Blade: Foreach Loop',
    type: 'snippet',
  }),
  snippetCompletion('@foreach (${1:$items} as ${2:$key} => ${3:$item})\n\t${4}\n@endforeach', {
    label: '@foreach-kv',
    detail: 'Blade: Foreach Key => Value Loop',
    type: 'snippet',
  }),
  snippetCompletion(
    '@forelse (${1:$items} as ${2:$item})\n\t${3}\n@empty\n\t${4:No items found.}\n@endforelse',
    {
      label: '@forelse',
      detail: 'Blade: Forelse Loop with Empty Fallback',
      info: 'Loop through iterable or show empty message when array is empty.',
      type: 'snippet',
    }
  ),
  snippetCompletion('@for (${1:$i} = 0; ${1:$i} < ${2:10}; ${1:$i}++)\n\t${3}\n@endfor', {
    label: '@for',
    detail: 'Blade: For Loop',
    type: 'snippet',
  }),
  snippetCompletion('@while (${1:condition})\n\t${2}\n@endwhile', {
    label: '@while',
    detail: 'Blade: While Loop',
    type: 'snippet',
  }),
  snippetCompletion('@continue(${1:$condition})', {
    label: '@continue',
    detail: 'Blade: Continue Loop Iteration',
    type: 'snippet',
  }),
  snippetCompletion('@break(${1:$condition})', {
    label: '@break',
    detail: 'Blade: Break Out of Loop',
    type: 'snippet',
  }),

  // --- FORMS, ATTRIBUTES & SECURITY ---
  snippetCompletion('@csrf', {
    label: '@csrf',
    detail: 'Blade: Hidden CSRF Token Field',
    info: 'Generate a hidden CSRF token input field for form validation.',
    type: 'snippet',
  }),
  snippetCompletion("@method('${1:PUT}')", {
    label: '@method',
    detail: 'Blade: HTTP Method Spoofing',
    info: 'Generate a hidden _method input field (PUT, PATCH, DELETE).',
    type: 'snippet',
  }),
  snippetCompletion(
    `@error('\${1:field}')\n\t<div class="invalid-feedback d-block">{{ $message }}</div>\n@enderror`,
    {
      label: '@error',
      detail: 'Blade: Form Validation Error Block',
      info: 'Render markup and display validation error message for a given field.',
      type: 'snippet',
    }
  ),
  snippetCompletion("@class([\n\t'${1:p-4}' => true,\n\t'${2:font-bold}' => ${3:$isActive},\n])", {
    label: '@class',
    detail: 'Blade: Conditional CSS Classes',
    type: 'snippet',
  }),
  snippetCompletion("@style([\n\t'${1:color: red}' => ${2:$hasError},\n])", {
    label: '@style',
    detail: 'Blade: Conditional Inline Styles',
    type: 'snippet',
  }),
  snippetCompletion('@checked(${1:$isActive})', {
    label: '@checked',
    detail: 'Blade: Conditional Checked Attribute',
    type: 'snippet',
  }),
  snippetCompletion('@selected(${1:$isSelected})', {
    label: '@selected',
    detail: 'Blade: Conditional Selected Attribute',
    type: 'snippet',
  }),
  snippetCompletion('@disabled(${1:$isDisabled})', {
    label: '@disabled',
    detail: 'Blade: Conditional Disabled Attribute',
    type: 'snippet',
  }),
  snippetCompletion('@readonly(${1:$isReadOnly})', {
    label: '@readonly',
    detail: 'Blade: Conditional Readonly Attribute',
    type: 'snippet',
  }),
  snippetCompletion('@required(${1:$isRequired})', {
    label: '@required',
    detail: 'Blade: Conditional Required Attribute',
    type: 'snippet',
  }),

  // --- COMPONENTS, PHP, ASSETS & STACKS ---
  snippetCompletion("@component('${1:component.name}')\n\t${2}\n@endcomponent", {
    label: '@component',
    detail: 'Blade: Component Block',
    type: 'snippet',
  }),
  snippetCompletion("@slot('${1:header}')\n\t${2}\n@endslot", {
    label: '@slot',
    detail: 'Blade: Named Component Slot',
    type: 'snippet',
  }),
  snippetCompletion("<x-slot:${1:header}>\n\t${2}\n</x-slot>", {
    label: 'x-slot',
    detail: 'Blade: Anonymous Named x-slot',
    type: 'snippet',
  }),
  snippetCompletion("<x-${1:component} ${2::prop=\"$value\"}>\n\t${3}\n</x-${1:component}>", {
    label: 'x-component',
    detail: 'Blade: Component Tag Wrapper',
    type: 'snippet',
  }),
  snippetCompletion("@props([\n\t'${1:variant}' => '${2:primary}',\n])", {
    label: '@props',
    detail: 'Blade: Component Props Declaration',
    info: 'Define default properties and attributes for Blade components.',
    type: 'snippet',
  }),
  snippetCompletion("@aware([\n\t'${1:color}' => '${2:gray}',\n])", {
    label: '@aware',
    detail: 'Blade: Parent Component Aware Props',
    type: 'snippet',
  }),
  snippetCompletion('@php\n\t${1}\n@endphp', {
    label: '@php',
    detail: 'Blade: Raw PHP Block',
    type: 'snippet',
  }),
  snippetCompletion('@php(${1:$value = null})', {
    label: '@php-inline',
    detail: 'Blade: Inline PHP Statement',
    type: 'snippet',
  }),
  snippetCompletion("@use('${1:App\\Models\\User}')", {
    label: '@use',
    detail: 'Blade: Import PHP Class/Namespace',
    type: 'snippet',
  }),
  snippetCompletion("@inject('${1:service}', '${2:App\\Services\\ExampleService}')", {
    label: '@inject',
    detail: 'Blade: Resolve Service From Container',
    type: 'snippet',
  }),
  snippetCompletion('@json(${1:$data})', {
    label: '@json',
    detail: 'Blade: Safely Render JSON',
    type: 'snippet',
  }),
  snippetCompletion('{{ Js::from(${1:$data}) }}', {
    label: '@js',
    detail: 'Blade: Render Data Safely For JS',
    type: 'snippet',
  }),
  snippetCompletion("@vite(['${1:resources/css/app.css}', '${2:resources/js/app.js}'])", {
    label: '@vite',
    detail: 'Blade: Vite Asset Bundler Tag',
    info: 'Inject compiled CSS and JavaScript assets via Laravel Vite plugin.',
    type: 'snippet',
  }),
  snippetCompletion("@push('${1:scripts}')\n\t${2}\n@endpush", {
    label: '@push',
    detail: 'Blade: Push Content to Stack',
    type: 'snippet',
  }),
  snippetCompletion("@pushOnce('${1:scripts}')\n\t${2}\n@endpushOnce", {
    label: '@pushOnce',
    detail: 'Blade: Push Content Once to Stack',
    type: 'snippet',
  }),
  snippetCompletion("@pushIf(${1:$condition}, '${2:scripts}')\n\t${3}\n@endpushIf", {
    label: '@pushIf',
    detail: 'Blade: Conditionally Push to Stack',
    type: 'snippet',
  }),
  snippetCompletion("@prepend('${1:scripts}')\n\t${2}\n@endprepend", {
    label: '@prepend',
    detail: 'Blade: Prepend Content to Stack',
    type: 'snippet',
  }),
  snippetCompletion("@stack('${1:scripts}')", {
    label: '@stack',
    detail: 'Blade: Render Named Stack',
    type: 'snippet',
  }),
  snippetCompletion('@once\n\t${1}\n@endonce', {
    label: '@once',
    detail: 'Blade: Evaluate Block Only Once',
    type: 'snippet',
  }),
  snippetCompletion('@verbatim\n\t${1}\n@endverbatim', {
    label: '@verbatim',
    detail: 'Blade: Raw Unparsed Template Block',
    type: 'snippet',
  }),

  // --- LIVEWIRE & ALPINE ---
  snippetCompletion("@livewire('${1:component-name}', [${2}])", {
    label: '@livewire',
    detail: 'Blade: Livewire Component Directive',
    info: 'Render a dynamic Livewire component into the view.',
    type: 'snippet',
  }),
  snippetCompletion('@livewireStyles', {
    label: '@livewireStyles',
    detail: 'Blade: Livewire Styles Tag',
    type: 'snippet',
  }),
  snippetCompletion('@livewireScripts', {
    label: '@livewireScripts',
    detail: 'Blade: Livewire Scripts Tag',
    type: 'snippet',
  }),
  snippetCompletion("@entangle('${1:property}')", {
    label: '@entangle',
    detail: 'Livewire: Entangle Property With Alpine',
    type: 'snippet',
  }),
  snippetCompletion("@persist('${1:player}')\n\t${2}\n@endpersist", {
    label: '@persist',
    detail: 'Livewire: Persist Element Across Navigation',
    type: 'snippet',
  }),
  snippetCompletion("@teleport('${1:body}')\n\t${2}\n@endteleport", {
    label: '@teleport',
    detail: 'Livewire: Teleport Markup to Selector',
    type: 'snippet',
  }),
  snippetCompletion('wire:model="${1:property}"', {
    label: 'wire-model',
    detail: 'Livewire: wire:model Binding',
    type: 'snippet',
  }),
  snippetCompletion('wire:click="${1:action}"', {
    label: 'wire-click',
    detail: 'Livewire: wire:click Handler',
    type: 'snippet',
  }),
  snippetCompletion('wire:submit="${1:save}"', {
    label: 'wire-submit',
    detail: 'Livewire: wire:submit Handler',
    type: 'snippet',
  }),
  snippetCompletion('<div wire:loading${1:.delay}>\n\t${2:Loading...}\n</div>', {
    label: 'wire-loading',
    detail: 'Livewire: Loading Indicator Block',
    type: 'snippet',
  }),

  // --- PRACTICAL BLADE SCAFFOLDS ---
  snippetCompletion(
    `<!DOCTYPE html>\n<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">\n<head>\n\t<meta charset="utf-8">\n\t<meta name="viewport" content="width=device-width, initial-scale=1">\n\t<title>@yield('title', config('app.name'))</title>\n\t@vite(['resources/css/app.css', 'resources/js/app.js'])\n\t@stack('styles')\n</head>\n<body>\n\t<main>\n\t\t@yield('content')\n\t</main>\n\t@stack('scripts')\n</body>\n</html>`,
    {
      label: 'b-layout',
      detail: 'Blade: Full HTML5 App Layout',
      type: 'snippet',
    }
  ),
  snippetCompletion(
    `@extends('\${1:layouts.app}')\n\n@section('title', '\${2:Page Title}')\n\n@section('content')\n\t\${3}\n@endsection`,
    {
      label: 'b-page',
      detail: 'Blade: Child Page Extending Layout',
      type: 'snippet',
    }
  ),
  snippetCompletion(
    `<form action="{{ route('\${1:items.store}') }}" method="POST">\n\t@csrf\n\t\${2}\n\t<button type="submit">\${3:Submit}</button>\n</form>`,
    {
      label: 'b-form',
      detail: 'Blade: POST Form with @csrf',
      type: 'snippet',
    }
  ),
  snippetCompletion(
    `<form action="{{ route('\${1:items.update}', \${2:$item}) }}" method="POST">\n\t@csrf\n\t@method('\${3:PUT}')\n\t\${4}\n\t<button type="submit">\${5:Update}</button>\n</form>`,
    {
      label: 'b-form-put',
      detail: 'Blade: PUT/PATCH Form with @csrf & @method',
      type: 'snippet',
    }
  ),
  snippetCompletion(
    `<div class="mb-3">\n\t<label for="\${1:name}" class="form-label">\${2:Label}</label>\n\t<input type="\${3:text}" id="\${1:name}" name="\${1:name}" value="{{ old('\${1:name}') }}" class="form-control @error('\${1:name}') is-invalid @enderror">\n\t@error('\${1:name}')\n\t\t<div class="invalid-feedback">{{ $message }}</div>\n\t@enderror\n</div>`,
    {
      label: 'b-input',
      detail: 'Blade: Form Input with old() & @error',
      type: 'snippet',
    }
  ),
  snippetCompletion(
    `<div class="card">\n\t<div class="card-header">\${1:Title}</div>\n\t<div class="card-body">\n\t\t\${2}\n\t</div>\n</div>`,
    {
      label: 'b-card',
      detail: 'Blade: Card Component Markup',
      type: 'snippet',
    }
  ),
  snippetCompletion(
    `@if (session('\${1:success}'))\n\t<div class="alert alert-\${2:success}" role="alert">\n\t\t{{ session('\${1:success}') }}\n\t</div>\n@endif`,
    {
      label: 'b-alert',
      detail: 'Blade: Session Flash Alert Banner',
      type: 'snippet',
    }
  ),
  snippetCompletion(
    `<table class="table">\n\t<thead>\n\t\t<tr>\n\t\t\t<th>\${1:Name}</th>\n\t\t</tr>\n\t</thead>\n\t<tbody>\n\t\t@forelse (\${2:$items} as \${3:$item})\n\t\t\t<tr>\n\t\t\t\t<td>{{ \${3:$item}->\${4:name} }}</td>\n\t\t\t</tr>\n\t\t@empty\n\t\t\t<tr>\n\t\t\t\t<td colspan="1">\${5:No records found.}</td>\n\t\t\t</tr>\n\t\t@endforelse\n\t</tbody>\n</table>`,
    {
      label: 'b-table',
      detail: 'Blade: Table with @forelse Fallback',
      type: 'snippet',
    }
  ),

  // --- DEBUGGING & ECHO ---
  snippetCompletion('@dd(${1:$variable})', {
    label: '@dd',
    detail: 'Blade: Dump and Die Debugging',
    info: 'Dump variables and terminate execution directly in Blade.',
    type: 'snippet',
  }),
  snippetCompletion('@dump(${1:$variable})', {
    label: '@dump',
    detail: 'Blade: Dump Variable',
    type: 'snippet',
  }),
  snippetCompletion('{{-- ${1:comment} --}}', {
    label: 'b-comment',
    detail: 'Blade: Hidden Comment ({{-- --}})',
    type: 'snippet',
  }),
  snippetCompletion('{{ ${1:$variable} }}', {
    label: 'b-echo',
    detail: 'Blade: Escaped Echo ({{ }})',
    type: 'snippet',
  }),
  snippetCompletion('{!! ${1:$html} !!}', {
    label: 'b-raw',
    detail: 'Blade: Unescaped Raw Echo ({!! !!})',
    type: 'snippet',
  }),
];
