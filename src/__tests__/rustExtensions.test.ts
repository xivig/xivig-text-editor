import { describe, it, expect } from 'vitest';
import {
  detectRustToolchain,
  parseRustSymbols,
  buildCargoCliCommand,
  createRustCompletionSource,
  parseCargoToml,
  validateCargoToml,
  createTomlCompletionSource,
  buildCodeLldbLaunchConfig,
  buildRustPanicBreakpointArgs,
  parseCratesDependencies,
  checkCratesUpdates,
  RUST_DOCS,
  inferRustTypeHints,
  createRustTypeHintsExtension,
} from '../extensions/builtin/rust';
import { extractDocumentSymbols } from '../components/editor/codeIntelligence';
import { detectLanguageName, getLanguageExtension, tomlLanguage } from '../components/editor/languageSupport';
import { EditorState } from '@codemirror/state';
import { CompletionContext } from '@codemirror/autocomplete';

describe('Category 14: Rust Development Extensions', () => {
  describe('rust-analyzer', () => {
    it('detects cargo and rustc toolchain executables', () => {
      const candidates = [
        'C:/Users/User/.cargo/bin/cargo.exe',
        'C:/Users/User/.cargo/bin/rustc.exe',
      ];
      const toolchain = detectRustToolchain(candidates);
      expect(toolchain).not.toBeNull();
      expect(toolchain?.cargoPath).toContain('cargo.exe');
      expect(toolchain?.rustcPath).toContain('rustc.exe');
    });

    it('parses functions, structs, enums, traits, impls, and modules with visibility', () => {
      const rustCode = `
pub mod network;

pub struct ServerConfig {
    port: u16,
}

pub(crate) enum Status {
    Active,
    Idle,
}

pub trait Service {
    fn serve(&self);
}

impl Service for ServerConfig {
    fn serve(&self) {}
}

pub async fn start_server(cfg: ServerConfig) {
    println!("Starting server on port {}", cfg.port);
}
      `;

      const symbols = parseRustSymbols(rustCode);
      expect(symbols.length).toBeGreaterThanOrEqual(6);

      const modSym = symbols.find((s) => s.kind === 'mod');
      expect(modSym?.name).toBe('network');
      expect(modSym?.visibility).toBe('pub');

      const structSym = symbols.find((s) => s.kind === 'struct');
      expect(structSym?.name).toBe('ServerConfig');
      expect(structSym?.visibility).toBe('pub');

      const enumSym = symbols.find((s) => s.kind === 'enum');
      expect(enumSym?.name).toBe('Status');
      expect(enumSym?.visibility).toBe('pub(crate)');

      const traitSym = symbols.find((s) => s.kind === 'trait');
      expect(traitSym?.name).toBe('Service');

      const fnSym = symbols.find((s) => s.name === 'start_server');
      expect(fnSym?.kind).toBe('fn');
      expect(fnSym?.visibility).toBe('pub');
    });

    it('builds Cargo CLI execution commands with release and package options', () => {
      const checkCmd = buildCargoCliCommand('check');
      expect(checkCmd).toBe('cargo check');

      const buildRelease = buildCargoCliCommand('build', true, 'xivig-core');
      expect(buildRelease).toBe('cargo build --release -p xivig-core');

      const testCmd = buildCargoCliCommand('test', false);
      expect(testCmd).toBe('cargo test');
    });

    it('provides CodeMirror completion for Rust keywords and core types', () => {
      const state = EditorState.create({ doc: 'as' });
      const context = new CompletionContext(state, 2, true);
      const source = createRustCompletionSource();
      const res = source(context);

      expect(res).not.toBeNull();
      const labels = res!.options.map((o) => o.label);
      expect(labels).toContain('async');
    });
  });

  describe('Even Better TOML (Cargo.toml)', () => {
    const tomlDoc = `
[package]
name = "xivig_renderer"
version = "1.5.0"
edition = "2021"

[dependencies]
serde = "1.0.197"
tokio = { version = "1.36.0", features = ["full"] }

[dev-dependencies]
criterion = "0.5.1"
    `;

    it('parses package metadata and dependencies from Cargo.toml', () => {
      const pkg = parseCargoToml(tomlDoc);
      expect(pkg).not.toBeNull();
      expect(pkg?.name).toBe('xivig_renderer');
      expect(pkg?.version).toBe('1.5.0');
      expect(pkg?.edition).toBe('2021');

      expect(pkg?.dependencies['serde']).toEqual({ name: 'serde', version: '1.0.197' });
      expect(pkg?.dependencies['tokio']).toEqual({
        name: 'tokio',
        version: '1.36.0',
        features: ['full'],
      });
      expect(pkg?.devDependencies['criterion']).toEqual({ name: 'criterion', version: '0.5.1' });
    });

    it('validates Cargo.toml semantic versioning and required keys', () => {
      const val = validateCargoToml(tomlDoc);
      expect(val.valid).toBe(true);
      expect(val.errors).toHaveLength(0);

      const invalidToml = `
[package]
name = "broken"
version = "invalid-semver"
      `;
      const invalidVal = validateCargoToml(invalidToml);
      expect(invalidVal.valid).toBe(false);
      expect(invalidVal.errors[0]).toContain("Invalid semantic version 'invalid-semver'");
    });

    it('provides CodeMirror completion for Cargo.toml sections', () => {
      const state = EditorState.create({ doc: '[dep' });
      const context = new CompletionContext(state, 4, true);
      const source = createTomlCompletionSource();
      const res = source(context);

      expect(res).not.toBeNull();
      const labels = res!.options.map((o) => o.label);
      expect(labels.some((l) => l.includes('[dependencies]'))).toBe(true);
    });
  });

  describe('CodeLLDB Native Debugger', () => {
    it('builds CodeLLDB launch configuration', () => {
      const config = buildCodeLldbLaunchConfig('target/debug/xivig_server', ['--port', '8080'], '${workspaceFolder}/backend', true);
      expect(config.name).toBe('Debug xivig_server');
      expect(config.type).toBe('lldb');
      expect(config.request).toBe('launch');
      expect(config.program).toBe('target/debug/xivig_server');
      expect(config.args).toEqual(['--port', '8080']);
      expect(config.cwd).toBe('${workspaceFolder}/backend');
      expect(config.stopOnEntry).toBe(true);
    });

    it('generates Rust panic breakpoint interceptor commands', () => {
      const args = buildRustPanicBreakpointArgs();
      expect(args).toContain('breakpoint set --name rust_panic');
      expect(args).toContain('breakpoint set --name core::panicking::panic');
    });
  });

  describe('Crates Dependency Manager', () => {
    const cargoToml = `
[dependencies]
serde = "1.0.190"
tokio = "1.30.0"
    `;

    it('extracts dependency names with their line numbers', () => {
      const deps = parseCratesDependencies(cargoToml);
      expect(deps).toHaveLength(2);
      expect(deps[0]).toEqual({ name: 'serde', currentVersion: '1.0.190', line: 3 });
      expect(deps[1]).toEqual({ name: 'tokio', currentVersion: '1.30.0', line: 4 });
    });

    it('detects available crate updates against simulated crates.io registry', () => {
      const deps = [
        { name: 'serde', currentVersion: '1.0.190' },
        { name: 'tokio', currentVersion: '1.36.0' },
      ];
      const registry = {
        serde: '1.0.200',
        tokio: '1.36.0',
      };

      const results = checkCratesUpdates(deps, registry);
      expect(results[0].hasUpdate).toBe(true);
      expect(results[0].latest).toBe('1.0.200');

      expect(results[1].hasUpdate).toBe(false);
      expect(results[1].latest).toBe('1.36.0');
    });
  });

  describe('Rust Language Pack', () => {
    it('scopes Rust and TOML completions when predicate is provided', () => {
      const state = EditorState.create({ doc: 'fn ' });
      const ctx = new CompletionContext(state, 2, true);

      const nonRust = createRustCompletionSource(() => false);
      expect(nonRust(ctx)).toBeNull();

      const rustOnly = createRustCompletionSource(() => true);
      expect(rustOnly(ctx)?.options.some((o) => o.label === 'fn')).toBe(true);

      const tomlState = EditorState.create({ doc: '[pac' });
      const tomlCtx = new CompletionContext(tomlState, 4, true);
      expect(createTomlCompletionSource(() => false)(tomlCtx)).toBeNull();
      expect(createTomlCompletionSource(() => true)(tomlCtx)?.options.length).toBeGreaterThan(0);
    });

    it('provides Rust macro, dot-method, and attribute completions', () => {
      const macroState = EditorState.create({ doc: 'pri' });
      const macroRes = createRustCompletionSource(() => true)(new CompletionContext(macroState, 3, true));
      expect(macroRes?.options.some((o) => o.label === 'println!')).toBe(true);

      const methodState = EditorState.create({ doc: 'val.unw' });
      const methodRes = createRustCompletionSource(() => true)(new CompletionContext(methodState, 7, true));
      expect(methodRes?.options.some((o) => o.label === 'unwrap()')).toBe(true);

      const attrState = EditorState.create({ doc: '#[der' });
      const attrRes = createRustCompletionSource(() => true)(new CompletionContext(attrState, 5, true));
      expect(attrRes?.options.some((o) => o.label === '#[derive(Debug, Clone)]')).toBe(true);
    });

    it('extracts Rust symbols without treating #[attributes] as Markdown headings', () => {
      const code = `
#[derive(Debug, Clone)]
pub struct User {
  pub name: String,
}

#[test]
fn creates_user() {}
      `;
      const symbols = extractDocumentSymbols(code, 'rust');
      expect(symbols.some((s) => s.kind === 'heading')).toBe(false);
      expect(symbols.some((s) => s.name === 'User' && s.kind === 'class')).toBe(true);
      expect(symbols.some((s) => s.name === 'creates_user()' && s.kind === 'function')).toBe(true);
    });

    it('resolves TOML syntax highlighting and Rust hover docs', () => {
      expect(getLanguageExtension('Cargo.toml')).toBe(tomlLanguage);
      expect(detectLanguageName('Cargo.toml')).toBe('TOML');
      expect(RUST_DOCS.Option?.signature).toContain('enum Option<T>');
      expect(RUST_DOCS.println?.name).toBe('println!');
    });
  });

  describe('Rust Inlay Type Hints', () => {
    it('infers primitive, literal, suffix, string, and byte types', () => {
      const code = [
        'let count = 42;',
        'let big = 100u64;',
        'let price = 9.99;',
        'let half = 0.5f32;',
        'let ok = true;',
        'let ch = \'a\';',
        'let b = b\'x\';',
        'let msg = "hello";',
        'let raw = r#"world"#;',
        'let bytes = b"abc";',
      ].join('\n');

      const hints = inferRustTypeHints(code);
      const byName = Object.fromEntries(hints.map((h) => [h.name, h.type]));

      expect(byName).toEqual({
        count: 'i32',
        big: 'u64',
        price: 'f64',
        half: 'f32',
        ok: 'bool',
        ch: 'char',
        b: 'u8',
        msg: '&str',
        raw: '&str',
        bytes: '&[u8]',
      });
    });

    it('infers String, Vec, Option, Result, smart pointers, tuples, and arrays', () => {
      const code = [
        'let name = String::from("XivCode");',
        'let greeting = format!("hi {}", name);',
        'let nums = vec![1, 2, 3];',
        'let empty_vec = Vec::new();',
        'let map = HashMap::new();',
        'let opt = Some(42);',
        'let ok_val = Ok("done");',
        'let err_val = Err(404u16);',
        'let boxed = Box::new(true);',
        'let pair = (1, "a");',
        'let arr = [0u8; 4];',
      ].join('\n');

      const hints = inferRustTypeHints(code);
      const byName = Object.fromEntries(hints.map((h) => [h.name, h.type]));

      expect(byName).toEqual({
        name: 'String',
        greeting: 'String',
        nums: 'Vec<i32>',
        empty_vec: 'Vec<_>',
        map: 'HashMap<_, _>',
        opt: 'Option<i32>',
        ok_val: 'Result<&str, _>',
        err_val: 'Result<_, u16>',
        boxed: 'Box<bool>',
        pair: '(i32, &str)',
        arr: '[u8; 4]',
      });
    });

    it('propagates variables, unwraps methods, resolves turbofish, casts, and function returns', () => {
      const code = [
        'fn compute(n: i32) -> User {',
        '    User::new()',
        '}',
        'async fn load_count() -> usize { 1 }',
        'let raw = "42";',
        'let owned = raw.to_string();',
        'let len = owned.len();',
        'let parsed = raw.parse::<i64>();',
        'let num = parsed.unwrap();',
        'let user = compute(1);',
        'let copy = user.clone();',
        'let async_len = load_count().await;',
        'let wide = num as i128;',
        'let explicit: f64 = 1.0;',
        'let _ = 123;',
        '// let commented = 99;',
      ].join('\n');

      const hints = inferRustTypeHints(code);
      const byName = Object.fromEntries(hints.map((h) => [h.name, h.type]));

      expect(byName.raw).toBe('&str');
      expect(byName.owned).toBe('String');
      expect(byName.len).toBe('usize');
      expect(byName.parsed).toBe('Result<i64, _>');
      expect(byName.num).toBe('i64');
      expect(byName.user).toBe('User');
      expect(byName.copy).toBe('User');
      expect(byName.async_len).toBe('usize');
      expect(byName.wide).toBe('i128');
      expect(byName.explicit).toBeUndefined();
      expect(byName._).toBeUndefined();
      expect(byName.commented).toBeUndefined();
    });

    it('infers for-loop element types and creates CodeMirror ViewPlugin cleanly', () => {
      const code = [
        'let items = vec!["a", "b"];',
        'for item in items.iter() {',
        '    println!("{}", item);',
        '}',
        'for idx in 0..5 {',
        '    println!("{}", idx);',
        '}',
        'for line in "a\\nb".lines() {',
        '    println!("{}", line);',
        '}',
      ].join('\n');

      const hints = inferRustTypeHints(code);
      const byName = Object.fromEntries(hints.map((h) => [h.name, h.type]));
      expect(byName.item).toBe('&&str');
      expect(byName.idx).toBe('i32');
      expect(byName.line).toBe('&str');

      // Extension creates valid state for both Rust and non-Rust predicates
      expect(() =>
        EditorState.create({
          doc: 'let x = 42;',
          extensions: [createRustTypeHintsExtension(() => true)],
        })
      ).not.toThrow();
    });
  });
});
