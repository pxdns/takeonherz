package net.ada.herz.webgui.util;

public class Sordidabilis<T> {
    T currentValue;
    T newValue;
    boolean pending = false;

    public Sordidabilis(T value) {
        currentValue = value;
    }

    public void push() {
        if (pending) {
            currentValue = newValue;
            pending = false;
        }
    }

    public Sordidabilis<T> cancel() {
        pending = false;
        newValue = null;
        return this;
    }

    public Sordidabilis<T> set(T value) {
        newValue = value;
        pending = true;
        return this;
    }

    public T get() {
        return currentValue;
    }

    public T getQueued() {
        return pending ? newValue : null;
    }

    public boolean hasPending() {
        return pending;
    }
}
