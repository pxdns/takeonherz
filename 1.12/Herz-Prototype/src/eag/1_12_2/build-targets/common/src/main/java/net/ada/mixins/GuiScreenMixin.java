package net.ada.mixins;

import net.ada.Client;
import net.ada.api.eventbus.events.impl.input.*;
import net.lax1dude.eaglercraft.Keyboard;
import net.lax1dude.eaglercraft.Mouse;
import net.minecraft.client.gui.GuiScreen;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Redirect;

@Mixin(GuiScreen.class)
public class GuiScreenMixin {

    @Redirect(
            method = "handleInput",
            at = @At(
                    value = "INVOKE",
                    target = "Lnet/lax1dude/eaglercraft/Keyboard;next()Z"
            )
    )
    private boolean herz$GuiScreen$keyboardNext() {
        boolean next = Keyboard.next();

        if (next) {
            if (Keyboard.getEventKeyState()) {
                Client.INSTANCE.getEventBus().fireEvent(KeyDownEvent.class,
                        new KeyDownEvent(Keyboard.getEventCharacter(), Keyboard.getEventKey(), KeyInteractLocation.OUTGAME));
            } else {
                Client.INSTANCE.getEventBus().fireEvent(KeyReleasedEvent.class,
                        new KeyReleasedEvent(Keyboard.getEventCharacter(), Keyboard.getEventKey(), KeyInteractLocation.OUTGAME));
            }
        }

        return next;
    }

    @Redirect(
            method = "handleInput",
            at = @At(
                    value = "INVOKE",
                    target = "Lnet/lax1dude/eaglercraft/Mouse;next()Z"
            )
    )
    private boolean herz$GuiScreen$mouseNext() {
        boolean next = Mouse.next();

        if (next) {
            int btn = Mouse.getEventButton();
            boolean state = Mouse.getEventButtonState();
            if (btn != -1) {
                if (state) {
                    Client.INSTANCE.getEventBus().fireEvent(MouseDownEvent.class,
                            new MouseDownEvent(Mouse.getX(), Mouse.getY(), btn));
                } else {
                    Client.INSTANCE.getEventBus().fireEvent(MouseReleasedEvent.class,
                            new MouseReleasedEvent(Mouse.getX(), Mouse.getY(), btn));
                }
            }
            int dWheel = Mouse.getEventDWheel();
            if (dWheel != 0) {
                Client.INSTANCE.getEventBus().fireEvent(MouseScrollEvent.class,
                        new MouseScrollEvent(Mouse.getX(), Mouse.getY(), dWheel));
            }
        }

        return next;
    }
}
