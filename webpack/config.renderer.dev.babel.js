/**
 * Build config for development electron renderer process that uses
 * Hot-Module-Replacement
 *
 * https://webpack.js.org/concepts/hot-module-replacement/
 */

import path from 'path';
import fs from 'fs';
import webpack from 'webpack';
import chalk from 'chalk';
import merge from 'webpack-merge';
import { spawn, execSync } from 'child_process';
import baseConfig from './config.base';
import { PATHS } from '../app/constants/paths';
import { PORT } from '../config/env';
import CheckNodeEnv from '../internals/scripts/CheckNodeEnv';

const dll = path.resolve(PATHS.root, 'dll');
const manifest = path.resolve(dll, 'renderer.json');
const requiredByDLLConfig = module.parent.filename.includes(
  'config.renderer.dev.dll.babel'
);

// When an ESLint server is running, we can't set the NODE_ENV so we'll check if it's
// at the dev webpack config is not accidentally run in a production environment
if (process.env.NODE_ENV === 'production') {
  CheckNodeEnv('development');
}

/**
 * Warn if the DLL is not built
 */
if (!requiredByDLLConfig && !(fs.existsSync(dll) && fs.existsSync(manifest))) {
  console.info(
    chalk.black.bgYellow.bold(
      'The DLL files are missing. Sit back while we build them for you with "yarn build-dll"'
    )
  );
  execSync('yarn build-dll');
}

export default merge(baseConfig, {
  devtool: 'inline-source-map',
  mode: 'development',
  target: 'electron-renderer',
  entry: [
    'core-js',
    'regenerator-runtime/runtime',
    ...(process.env.PLAIN_HMR ? [] : ['react-hot-loader/patch']),
    // the dev server injects its client and the HMR runtime itself
    // (electron-renderer is a web platform); see devServer.client and hot.
    path.join(PATHS.app, 'index.js'),
  ],

  output: {
    publicPath: `http://localhost:${PORT}/dist/`,
    filename: 'renderer.dev.js',
  },

  module: {
    rules: [
      // Extract all .global.css to style.css as is
      {
        test: /\.global\.css$/,
        use: [
          {
            loader: 'style-loader',
          },
          {
            loader: 'css-loader',
            options: {
              sourceMap: true,
            },
          },
        ],
      },
      // Pipe other styles through css modules and append to style.css
      {
        test: /^((?!\.global).)*\.css$/,
        use: [
          {
            loader: 'style-loader',
          },
          {
            loader: 'css-loader',
            options: {
              modules: {
                localIdentName: '[path][name]__[local]__[hash:base64:5]',
              },
              sourceMap: true,
              importLoaders: 1,
            },
          },
        ],
      },
      // SASS support - compile all .global.scss files and pipe it to style.css
      {
        test: /\.global\.(scss|sass)$/,
        use: [
          {
            loader: 'style-loader',
          },
          {
            loader: 'css-loader',
            options: {
              sourceMap: true,
            },
          },
          {
            loader: 'sass-loader',
          },
        ],
      },
      // SASS support - compile all other .scss files and pipe it to style.css
      {
        test: /^((?!\.global).)*\.(scss|sass)$/,
        use: [
          {
            loader: 'style-loader',
          },
          {
            loader: 'css-loader',
            options: {
              modules: {
                localIdentName: '[path][name]__[local]__[hash:base64:5]',
              },
              sourceMap: true,
              importLoaders: 1,
            },
          },
          {
            loader: 'sass-loader',
          },
        ],
      },
      // SVG
      {
        test: /\.svg$/,
        use: {
          loader: 'url-loader',
          options: {
            limit: 10000,
            mimetype: 'image/svg+xml',
          },
        },
      },
      // Common Image Formats
      {
        test: /\.(?:ico|jpe?g|png|gif|webp)$/i,
        use: [
          {
            loader: 'url-loader',
            options: {
              limit: 10000,
              name: 'images/[path][name].[hash].[ext]',
            },
          },
        ],
      },
    ],
  },

  resolve: {
    alias: {
      'react-dom': '@hot-loader/react-dom',
    },
  },

  plugins: [
    requiredByDLLConfig
      ? null
      : new webpack.DllReferencePlugin({
          context: PATHS.root,
          manifest: require(manifest), // eslint-disable-line
          sourceType: 'var',
        }),

    // HotModuleReplacementPlugin is added by the dev server (devServer.hot)

    new webpack.NoEmitOnErrorsPlugin(),

    /**
     * Create global constants which can be configured at compile time.
     *
     * Useful for allowing different behaviour between development builds and
     * release builds
     *
     * NODE_ENV should be production so that modules do not perform certain
     * development checks
     *
     * By default, use 'development' as NODE_ENV. This can be overriden with
     * 'staging', for example, by changing the ENV variables in the npm scripts
     */
    new webpack.EnvironmentPlugin({
      NODE_ENV: 'development',
    }),

    new webpack.LoaderOptionsPlugin({
      debug: true,
    }),
  ],

  node: {
    __dirname: false,
    __filename: false,
  },

  stats: 'errors-only',

  // webpack-dev-server only logs warnings and errors (v3's noInfo)
  infrastructureLogging: {
    level: 'warn',
  },

  watchOptions: {
    aggregateTimeout: 300,
    ignored: /node_modules/,
  },

  devServer: {
    port: PORT,
    // gzip/brotli of the multi-MB inline-source-map bundle costs time on
    // every reload and saves nothing over localhost
    compress: false,
    // 'only': apply hot updates, never fall back to a full page reload
    hot: 'only',
    // 'all', not a list: app.html is a file:// page whose plain <script>
    // requests carry no Origin, so a list judges them by their file:// Referer,
    // which no entry can match (allowedOrigins entries must be http(s) origins)
    allowedOrigins: 'all',
    // everything the window loads from this server is under
    // output.publicPath (/dist/), which the dev middleware serves; left
    // unset, static would serve and watch ./public
    static: false,
    client: {
      // app.html is a file:// page; point the client at this server
      webSocketURL: `ws://localhost:${PORT}/ws`,
      overlay: false,
      // otherwise inherits infrastructureLogging.level and hides the
      // [webpack-dev-server] info lines (connect, rebuild, hot update) in
      // the window console
      logging: 'info',
    },
    onListening() {
      if (process.env.START_HOT) {
        console.info('Starting Main Process...');
        spawn('npm', ['run', 'start-main-dev'], {
          shell: true,
          env: process.env,
          stdio: 'inherit',
        })
          .on('close', (code) => process.exit(code))
          .on('error', (spawnError) => console.error(spawnError));
      }
    },
  },
});
