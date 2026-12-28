export interface RustDocItem {
  name: string;
  kind: 'method' | 'function' | 'property' | 'class' | 'keyword' | 'type';
  signature: string;
  doc: string;
  returns?: string;
  parameters?: { name: string; type: string; doc?: string }[];
}

export const RUST_DOCS: Record<string, RustDocItem> = {
  // Core Prelude Types
  Option: {
    name: 'Option<T>',
    kind: 'type',
    signature: 'pub enum Option<T> { None, Some(T) }',
    doc: 'Represents an optional value: every Option is either Some and contains a value, or None and does not.',
  },
  Result: {
    name: 'Result<T, E>',
    kind: 'type',
    signature: 'pub enum Result<T, E> { Ok(T), Err(E) }',
    doc: 'Type used for returning and propagating errors: Ok(T) represents success and Err(E) contains an error value.',
  },
  Vec: {
    name: 'Vec<T>',
    kind: 'type',
    signature: 'pub struct Vec<T, A = Global>',
    doc: 'A contiguous growable array type allocated on the heap.',
  },
  String: {
    name: 'String',
    kind: 'type',
    signature: 'pub struct String',
    doc: 'A UTF-8–encoded, growable, owned string.',
  },
  Box: {
    name: 'Box<T>',
    kind: 'type',
    signature: 'pub struct Box<T: ?Sized>',
    doc: 'A pointer type that uniquely owns a heap allocation of type T.',
  },
  Arc: {
    name: 'Arc<T>',
    kind: 'type',
    signature: 'pub struct Arc<T: ?Sized>',
    doc: 'A thread-safe reference-counting pointer (Atomically Reference Counted).',
  },
  Rc: {
    name: 'Rc<T>',
    kind: 'type',
    signature: 'pub struct Rc<T: ?Sized>',
    doc: 'A single-threaded reference-counting pointer.',
  },
  Mutex: {
    name: 'Mutex<T>',
    kind: 'type',
    signature: 'pub struct Mutex<T: ?Sized>',
    doc: 'A mutual exclusion primitive useful for protecting shared data across threads.',
  },
  RwLock: {
    name: 'RwLock<T>',
    kind: 'type',
    signature: 'pub struct RwLock<T: ?Sized>',
    doc: 'A reader-writer lock allowing multiple concurrent readers or one exclusive writer.',
  },
  HashMap: {
    name: 'HashMap<K, V>',
    kind: 'type',
    signature: 'pub struct HashMap<K, V, S = RandomState>',
    doc: 'A hash map implemented with quadratic probing and SIMD lookup.',
  },
  HashSet: {
    name: 'HashSet<T>',
    kind: 'type',
    signature: 'pub struct HashSet<T, S = RandomState>',
    doc: 'A hash set implemented as a HashMap where the value is ().',
  },
  PathBuf: {
    name: 'PathBuf',
    kind: 'type',
    signature: 'pub struct PathBuf',
    doc: 'An owned, mutable path (akin to String).',
  },

  // Common Traits
  Clone: {
    name: 'Clone',
    kind: 'class',
    signature: 'pub trait Clone: Sized { fn clone(&self) -> Self; }',
    doc: 'A common trait for the ability to explicitly duplicate an object.',
  },
  Copy: {
    name: 'Copy',
    kind: 'class',
    signature: 'pub trait Copy: Clone {}',
    doc: 'Types whose values can be duplicated simply by copying bits.',
  },
  Debug: {
    name: 'Debug',
    kind: 'class',
    signature: 'pub trait Debug { fn fmt(&self, f: &mut Formatter) -> Result; }',
    doc: 'Formats a value using the {:?} debug formatter.',
  },
  Display: {
    name: 'Display',
    kind: 'class',
    signature: 'pub trait Display { fn fmt(&self, f: &mut Formatter) -> Result; }',
    doc: 'Formats a value for user-facing output using {}.',
  },
  Default: {
    name: 'Default',
    kind: 'class',
    signature: 'pub trait Default: Sized { fn default() -> Self; }',
    doc: 'A trait for giving a type a useful default value.',
  },
  Iterator: {
    name: 'Iterator',
    kind: 'class',
    signature: 'pub trait Iterator { type Item; fn next(&mut self) -> Option<Self::Item>; }',
    doc: 'A trait for dealing with iterators and composable lazy transformations.',
  },
  From: {
    name: 'From<T>',
    kind: 'class',
    signature: 'pub trait From<T>: Sized { fn from(value: T) -> Self; }',
    doc: 'Used to do value-to-value conversions while consuming the input value.',
  },
  Into: {
    name: 'Into<T>',
    kind: 'class',
    signature: 'pub trait Into<T>: Sized { fn into(self) -> T; }',
    doc: 'A value-to-value conversion that consumes the input value; reciprocal of From.',
  },

  // Common Macros (looked up with or without trailing '!')
  println: {
    name: 'println!',
    kind: 'function',
    signature: 'macro_rules! println { ($($arg:tt)*) => ... }',
    doc: 'Prints to standard output, with a newline.',
    parameters: [{ name: 'fmt', type: 'format literal' }, { name: '...args', type: 'Display' }],
  },
  eprintln: {
    name: 'eprintln!',
    kind: 'function',
    signature: 'macro_rules! eprintln { ($($arg:tt)*) => ... }',
    doc: 'Prints to standard error (stderr), with a newline.',
    parameters: [{ name: 'fmt', type: 'format literal' }, { name: '...args', type: 'Display' }],
  },
  format: {
    name: 'format!',
    kind: 'function',
    signature: 'macro_rules! format { ($($arg:tt)*) => String }',
    doc: 'Creates a String using interpolation of runtime expressions.',
    returns: 'String',
    parameters: [{ name: 'fmt', type: 'format literal' }, { name: '...args', type: 'Display' }],
  },
  vec: {
    name: 'vec!',
    kind: 'function',
    signature: 'macro_rules! vec { ($($x:expr),*) => Vec<T> }',
    doc: 'Creates a Vec containing the given arguments.',
    returns: 'Vec<T>',
  },
  panic: {
    name: 'panic!',
    kind: 'function',
    signature: 'macro_rules! panic { ($($arg:tt)*) => ! }',
    doc: 'Panics the current thread with the given formatted message.',
  },
  dbg: {
    name: 'dbg!',
    kind: 'function',
    signature: 'macro_rules! dbg { ($val:expr) => T }',
    doc: 'Prints and returns the value of a given expression for quick debugging.',
  },
  todo: {
    name: 'todo!',
    kind: 'function',
    signature: 'macro_rules! todo { () => ! }',
    doc: 'Indicates unfinished code by panicking with "not yet implemented".',
  },
  assert_eq: {
    name: 'assert_eq!',
    kind: 'function',
    signature: 'macro_rules! assert_eq { ($left:expr, $right:expr) => () }',
    doc: 'Asserts that two expressions are equal to each other (using PartialEq).',
    parameters: [{ name: 'left', type: 'T' }, { name: 'right', type: 'T' }],
  },
  matches: {
    name: 'matches!',
    kind: 'function',
    signature: 'macro_rules! matches { ($expression:expr, $pattern:pat) => bool }',
    doc: 'Returns whether the given expression matches the provided pattern.',
    returns: 'bool',
  },

  // Common Methods
  unwrap: {
    name: 'unwrap',
    kind: 'method',
    signature: 'fn unwrap(self) -> T',
    doc: 'Returns the contained Some/Ok value, consuming self. Panics if None/Err.',
    returns: 'T',
  },
  expect: {
    name: 'expect',
    kind: 'method',
    signature: 'fn expect(self, msg: &str) -> T',
    doc: 'Returns the contained Some/Ok value, panicking with msg if None/Err.',
    returns: 'T',
    parameters: [{ name: 'msg', type: '&str', doc: 'Panic message if empty/error' }],
  },
  unwrap_or: {
    name: 'unwrap_or',
    kind: 'method',
    signature: 'fn unwrap_or(self, default: T) -> T',
    doc: 'Returns the contained Some/Ok value or a provided default.',
    parameters: [{ name: 'default', type: 'T' }],
  },
  unwrap_or_else: {
    name: 'unwrap_or_else',
    kind: 'method',
    signature: 'fn unwrap_or_else<F: FnOnce() -> T>(self, f: F) -> T',
    doc: 'Returns the contained value or computes it from a closure.',
    parameters: [{ name: 'f', type: 'FnOnce() -> T' }],
  },
  map: {
    name: 'map',
    kind: 'method',
    signature: 'fn map<U, F: FnOnce(T) -> U>(self, f: F) -> Option<U> | Result<U, E> | Map<Self, F>',
    doc: 'Applies a function to the contained value (or each iterator item).',
    parameters: [{ name: 'f', type: 'Fn(T) -> U' }],
  },
  and_then: {
    name: 'and_then',
    kind: 'method',
    signature: 'fn and_then<U, F>(self, op: F) -> Option<U> | Result<U, E>',
    doc: 'Returns None/Err if empty/error, otherwise calls op with the wrapped value and returns the result.',
    parameters: [{ name: 'op', type: 'FnOnce(T) -> Option<U> | Result<U, E>' }],
  },
  collect: {
    name: 'collect',
    kind: 'method',
    signature: 'fn collect<B: FromIterator<Self::Item>>(self) -> B',
    doc: 'Transforms an iterator into a collection such as Vec, HashMap, or String.',
  },
  to_string: {
    name: 'to_string',
    kind: 'method',
    signature: 'fn to_string(&self) -> String',
    doc: 'Converts the given value to a String using Display.',
    returns: 'String',
  },
  to_owned: {
    name: 'to_owned',
    kind: 'method',
    signature: 'fn to_owned(&self) -> Self::Owned',
    doc: 'Creates owned data from borrowed data, usually by cloning.',
  },
  clone: {
    name: 'clone',
    kind: 'method',
    signature: 'fn clone(&self) -> Self',
    doc: 'Returns a duplicate copy of the value.',
  },
  parse: {
    name: 'parse',
    kind: 'method',
    signature: 'fn parse<F: FromStr>(&self) -> Result<F, F::Err>',
    doc: 'Parses this string slice into another type implementing FromStr.',
  },
  iter: {
    name: 'iter',
    kind: 'method',
    signature: 'fn iter(&self) -> Iter<T>',
    doc: 'Returns an iterator yielding immutable references (&T).',
  },
  into_iter: {
    name: 'into_iter',
    kind: 'method',
    signature: 'fn into_iter(self) -> IntoIter<T>',
    doc: 'Creates a consuming iterator that yields owned values (T).',
  },
  ok_or: {
    name: 'ok_or',
    kind: 'method',
    signature: 'fn ok_or<E>(self, err: E) -> Result<T, E>',
    doc: 'Transforms an Option<T> into a Result<T, E>, mapping Some(v) to Ok(v) and None to Err(err).',
    parameters: [{ name: 'err', type: 'E' }],
  },
};
