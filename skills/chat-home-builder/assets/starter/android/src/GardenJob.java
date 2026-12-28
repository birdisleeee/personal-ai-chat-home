package org.chathome.mobile;

import android.app.job.*;

public final class GardenJob extends JobService {
    private volatile JobParameters active;
    public boolean onStartJob(JobParameters job) {
        active=job;
        new Thread(() -> {
            try { new Home(this).explore(true,""); }
            catch (Exception ignored) { /* A future scheduled check can recover. */ }
            finally { if (active==job) jobFinished(job,false); }
        }).start();
        return true;
    }
    public boolean onStopJob(JobParameters job) {
        active=null;
        return false;
    }
}
