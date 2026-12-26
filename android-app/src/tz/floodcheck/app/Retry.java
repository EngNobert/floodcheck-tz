package tz.floodcheck.app;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;

/** Sends waiting payment SMS as soon as the internet is back. */
public class Retry extends JobService {
    static void plan(Context c) {
        try {
            ((JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE)).schedule(
                new JobInfo.Builder(1, new ComponentName(c, Retry.class)).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setBackoffCriteria(60000, JobInfo.BACKOFF_POLICY_EXPONENTIAL).build());
        } catch (Exception ignored) {}
    }

    @Override public boolean onStartJob(JobParameters p) {
        new Thread(() -> { Fwd.flush(this); jobFinished(p, Fwd.queued(this) > 0 && !Fwd.prefs(this).getString("key", "").isEmpty()); }).start();
        return true;
    }

    @Override public boolean onStopJob(JobParameters p) { return true; }
}
