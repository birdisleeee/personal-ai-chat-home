package org.chathome.mobile;

import android.app.job.*;

public final class FollowJob extends JobService {
    private volatile JobParameters active;
    public boolean onStartJob(JobParameters params) {
        active=params;
        new Thread(()->{
            try {new Home(this).assistant.tick();}
            catch(Exception ignored) { /* Plans persist for the next run. */ }
            finally {if(active==params)jobFinished(params,false);}
        }).start();
        return true;
    }
    public boolean onStopJob(JobParameters params){active=null;return false;}
}
