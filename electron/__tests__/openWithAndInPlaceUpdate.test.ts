import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { extractPathFromArgv } from '../main/pathUtils';

describe('Windows Explorer "Open with" & In-Place Update Pipeline', () => {
  describe('extractPathFromArgv', () => {
    it('returns null when no file or folder arguments are provided', () => {
      const res = extractPathFromArgv(['XivCode.exe']);
      expect(res).toBeNull();
    });

    it('ignores CLI flags and options', () => {
      const res = extractPathFromArgv([
        'XivCode.exe',
        '--updated',
        '--force-run',
        '-v',
        '--disable-gpu',
        '.',
      ]);
      expect(res).toBeNull();
    });

    it('resolves an existing target file path passed as argument', () => {
      const packageJsonPath = path.resolve(__dirname, '../../package.json');
      const res = extractPathFromArgv(['XivCode.exe', packageJsonPath]);
      expect(res).toBe(packageJsonPath);
    });

    it('resolves an existing target directory path passed as argument', () => {
      const electronDir = path.resolve(__dirname, '..');
      const res = extractPathFromArgv(['electron.exe', '.', electronDir]);
      expect(res).toBe(electronDir);
    });
  });

  describe('NSIS In-Place Update & Explorer Context Menu Configuration', () => {
    const installerNshPath = path.resolve(__dirname, '../../build/installer.nsh');
    const packageJsonPath = path.resolve(__dirname, '../../package.json');

    it('ensures build/installer.nsh exists and is properly formatted', () => {
      expect(fs.existsSync(installerNshPath)).toBe(true);
      const content = fs.readFileSync(installerNshPath, 'utf-8');

      // Verifies right-click context menu registration for files, directories, and background
      expect(content).toContain('WriteRegStr SHELL_CONTEXT "Software\\Classes\\*\\shell\\Open with XivCode"');
      expect(content).toContain('WriteRegStr SHELL_CONTEXT "Software\\Classes\\Directory\\shell\\Open with XivCode"');
      expect(content).toContain('WriteRegStr SHELL_CONTEXT "Software\\Classes\\Directory\\Background\\shell\\Open with XivCode"');

      // Verifies in-place update protection (does not delete $INSTDIR during update)
      expect(content).toContain('customRemoveFiles');
      expect(content).toContain('${ifNot} ${isUpdated}');
      expect(content).toContain('RMDir /r $INSTDIR');
    });

    it('ensures package.json does not hijack Windows fileAssociations and configures safe macOS associations', () => {
      const pkg = JSON.parse(fs.readFileSync(packageJsonPath, 'utf-8'));
      expect(pkg.build?.nsis?.include).toBe('build/installer.nsh');
      expect(pkg.build?.nsis?.deleteAppDataOnUninstall).toBe(false);
      expect(pkg.build?.nsis?.differentialPackage).toBe(true);

      // Top-level / Windows fileAssociations must be absent so NSIS never overwrites default handlers
      expect(pkg.build?.fileAssociations).toBeUndefined();
      expect(pkg.build?.win?.fileAssociations).toBeUndefined();

      // macOS keeps non-hijacking Alternate rank associations without script extensions
      const macAssocs = pkg.build?.mac?.fileAssociations;
      expect(macAssocs).toBeDefined();
      expect(macAssocs.length).toBeGreaterThan(0);
      for (const entry of macAssocs) {
        expect(entry.rank).toBe('Alternate');
      }

      const associatedExts = macAssocs.flatMap((entry: { ext: string[] }) => entry.ext);
      for (const scriptExt of ['bat', 'cmd', 'sh', 'ps1']) {
        expect(associatedExts).not.toContain(scriptExt);
      }
    });

    it('cleans up legacy Source File associations and registers non-destructive Open With entries in build/installer.nsh', () => {
      const content = fs.readFileSync(installerNshPath, 'utf-8');
      expect(content).toContain('!macro _xivcodeRestoreLegacyAssoc');
      expect(content).toContain('!macro _xivcodeCleanLegacyFileAssociations');
      expect(content).toContain('!insertmacro _xivcodeRestoreLegacyAssoc "bat" "batfile"');
      expect(content).toContain('!insertmacro _xivcodeRestoreLegacyAssoc "cmd" "cmdfile"');
      expect(content).toContain('!insertmacro _xivcodeRestoreLegacyAssoc "sh" ""');
      expect(content).toContain('!insertmacro _xivcodeRestoreLegacyAssoc "ps1" "Microsoft.PowerShellScript.1"');
      expect(content).toContain('!insertmacro _xivcodeRestoreLegacyAssoc "txt" "txtfilelegacy"');
      expect(content).toContain('!insertmacro _xivcodeRestoreLegacyAssoc "html" "htmlfile"');
      expect(content).toContain('!insertmacro _xivcodeRestoreLegacyAssoc "xml" "xmlfile"');
      expect(content).toContain('WriteRegStr SHELL_CONTEXT "Software\\Classes\\Applications\\XivCode.exe"');
      expect(content).toContain('DeleteRegKey SHELL_CONTEXT "Software\\Classes\\Applications\\XivCode.exe"');
      expect(content).toContain('SHChangeNotify');
    });
  });
});
