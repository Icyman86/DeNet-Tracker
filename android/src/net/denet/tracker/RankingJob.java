package net.denet.tracker;

import android.app.job.*;
import android.content.ComponentName;
import android.content.Context;
import android.webkit.*;

public final class RankingJob extends JobService {
    private static final int JOB_ID = 101;
    private WebView worker;

    static void schedule(Context context) {
        JobScheduler scheduler = context.getSystemService(JobScheduler.class);
        if (scheduler.getPendingJob(JOB_ID) == null) {
            scheduler.schedule(new JobInfo.Builder(JOB_ID, new ComponentName(context, RankingJob.class))
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                .setPeriodic(6L * 3600000).setPersisted(true).build());
        }
    }

    @Override public boolean onStartJob(JobParameters params) {
        worker = new WebView(this);
        worker.getSettings().setJavaScriptEnabled(true);
        worker.getSettings().setDomStorageEnabled(true);
        worker.getSettings().setAllowFileAccess(false);
        worker.getSettings().setAllowContentAccess(false);
        worker.setWebViewClient(new AssetClient(this));
        worker.setWebChromeClient(new WebChromeClient() {
            @Override public void onReceivedTitle(WebView view, String title) {
                if (view == worker && ("recorded".equals(title) || "retry".equals(title))) {
                    view.post(() -> {
                        if (worker != view) return;
                        closeWorker();
                        jobFinished(params, "retry".equals(title));
                    });
                }
            }
        });
        worker.loadUrl("https://" + AssetClient.HOST + "/ranking.html");
        return true;
    }

    private void closeWorker() {
        if (worker != null) {
            WebView view = worker;
            worker = null;
            view.stopLoading();
            view.destroy();
        }
    }

    @Override public boolean onStopJob(JobParameters params) {
        closeWorker();
        return true;
    }
}
