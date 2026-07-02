const github = require('./github');
const context = require('./context');
const labels = require('./labels');

const MAX_FILES = 1000;

module.exports = (app) => {
  app.on([
    'pull_request.opened',
    'pull_request.reopened',
    'pull_request.synchronize',
    'pull_request.edited',
  ], async (ctx) => {
    if (context.blockedAccount(ctx)) {
      return;
    }

    if (context.changedFiles(ctx) > MAX_FILES) {
      return;
    }

    const isPublicRepo = context.isPublicRepo(ctx);
    const [additions, deletions] = await github.getAdditionsAndDeletions(app, ctx, isPublicRepo);

    let customLabels;
    try {
      customLabels = await ctx.config('labels.yml', labels.labels);
    } catch (err) {
      customLabels = labels.labels;
    }

    const [labelColor, label] = labels.generateSizeLabel(additions + deletions, customLabels);
    await github.removeExistingLabels(ctx, label, customLabels);
    await github.addLabel(ctx, label, labelColor);

    for (const key in customLabels) {
      if (customLabels[key].name === label) {
        if ('comment' in customLabels[key]) {
          await github.addCommentIfDoesntExist(ctx, customLabels[key].comment);
        }
      }
    }
  });
};
