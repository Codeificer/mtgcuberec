import fs from 'node:fs';
import path from 'node:path';

describe('Next.js build output isolation', () => {
  const appRoot = process.cwd();
  const nextConfig = fs.readFileSync(
    path.resolve(appRoot, 'next.config.js'),
    'utf8'
  );
  const tsconfig = JSON.parse(
    fs.readFileSync(path.resolve(appRoot, 'tsconfig.json'), 'utf8')
  ) as {
    include: string[];
    exclude: string[];
  };
  const gitignore = fs.readFileSync(
    path.resolve(appRoot, '.gitignore'),
    'utf8'
  );

  it('uses separate development and production artifact directories', () => {
    expect(nextConfig).toContain(
      "distDir: process.env.NODE_ENV === 'development' ? '.next-dev' : '.next'"
    );
  });

  it('makes development-generated route types available to TypeScript', () => {
    expect(tsconfig.include).toContain('.next-dev/types/**/*.ts');
    expect(tsconfig.exclude).toContain('.next-dev');
  });

  it('does not track development build artifacts', () => {
    expect(gitignore).toContain('/.next-dev/');
  });
});
