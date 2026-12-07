module.exports = {
  'src/**/*.{js,jsx,ts,tsx}': ['yarn lint', 'eslint'],
  '*.{json,yaml}': ['prettier --write'],
};
